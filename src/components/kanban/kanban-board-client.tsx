"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  horizontalListSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from "@dnd-kit/sortable";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertCircle,
  ArrowUpDown,
  BarChart3,
  CalendarDays,
  Check,
  Columns3,
  Command,
  FilterX,
  Kanban,
  Keyboard,
  Layers,
  List,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  UserCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { BoardActivitySheet } from "@/components/kanban/board-activity-sheet";
import { BoardCalendarView } from "@/components/kanban/board-calendar-view";
import { BoardInsightsDialog } from "@/components/kanban/board-insights-dialog";
import { BoardListView } from "@/components/kanban/board-list-view";
import { ColumnSettingsDialog } from "@/components/kanban/column-settings-dialog";
import { CommandPaletteDialog } from "@/components/kanban/command-palette-dialog";
import { CreateTaskDialog } from "@/components/kanban/create-task-dialog";
import { KanbanColumn } from "@/components/kanban/kanban-column";
import { ManageLabelsDialog } from "@/components/kanban/manage-labels-dialog";
import { TaskCard } from "@/components/kanban/task-card";
import { TaskDetailSheet } from "@/components/kanban/task-detail-sheet";
import type { TaskQuickActions } from "@/components/kanban/task-quick-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { TaskPriority } from "@/generated/prisma/enums";
import { resolveDoneColumnIds } from "@/lib/board-analytics";
import {
  BOARD_COLOR_LIST,
  getLabelColor,
  type BoardColorKey,
} from "@/lib/board-colors";
import { isOverdue } from "@/lib/format";
import {
  isEditableTarget,
  resolveBoardShortcut,
} from "@/lib/keyboard-shortcuts";
import { canManageBoards, canManageColumns, canManageLabels } from "@/lib/rbac";
import {
  flattenAndSortTasks,
  sortTasks,
  type BoardViewMode,
  type ListGroupByOption,
  type TaskSortOption,
} from "@/lib/task-sort";
import { cn } from "@/lib/utils";
import type { BoardPayload, ColumnWithTasks, TaskCardItem } from "@/types/kanban";

interface KanbanBoardClientProps {
  workspaceId: string;
  boardId: string;
  initialTaskId?: string | null;
}

export function KanbanBoardClient({
  workspaceId,
  boardId,
  initialTaskId = null,
}: KanbanBoardClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const [activeDragTask, setActiveDragTask] = useState<TaskCardItem | null>(
    null
  );
  const [activeDragColumn, setActiveDragColumn] =
    useState<ColumnWithTasks | null>(null);
  const isDragging = Boolean(activeDragTask || activeDragColumn);
  const snapshotRef = useRef<BoardPayload | undefined>(undefined);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Filters, View & Sort
  const [search, setSearch] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | TaskPriority>(
    "ALL"
  );
  const [labelFilter, setLabelFilter] = useState<string>("ALL");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [viewMode, setViewMode] = useState<BoardViewMode>("board");
  const [sortBy, setSortBy] = useState<TaskSortOption>("manual");
  const [listGroupBy, setListGroupBy] = useState<ListGroupByOption>("none");

  // Drawers & Dialogs
  const taskParam = searchParams.get("task");
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(
    taskParam ?? initialTaskId
  );
  const [prevTaskParam, setPrevTaskParam] = useState<string | null>(taskParam);
  if (taskParam !== prevTaskParam) {
    setPrevTaskParam(taskParam);
    if (taskParam) {
      setSelectedTaskId(taskParam);
    }
  }

  const handleCloseTaskSheet = useCallback(() => {
    setSelectedTaskId(null);
    if (searchParams.get("task")) {
      const next = new URLSearchParams(searchParams.toString());
      next.delete("task");
      const qs = next.toString();
      router.replace(
        qs
          ? `/workspaces/${workspaceId}/boards/${boardId}?${qs}`
          : `/workspaces/${workspaceId}/boards/${boardId}`,
        { scroll: false }
      );
    }
  }, [boardId, router, searchParams, workspaceId]);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [createTaskColumnId, setCreateTaskColumnId] = useState<string | null>(
    null
  );
  const [createTaskInitialTitle, setCreateTaskInitialTitle] = useState("");
  const [createTaskInitialDueDate, setCreateTaskInitialDueDate] = useState("");
  const [activityOpen, setActivityOpen] = useState(false);
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [labelsDialogOpen, setLabelsDialogOpen] = useState(false);
  const [addColOpen, setAddColOpen] = useState(false);
  const [newColTitle, setNewColTitle] = useState("");
  const [newColColor, setNewColColor] = useState<BoardColorKey | null>(null);
  const [newColWip, setNewColWip] = useState("");
  const [editingCol, setEditingCol] = useState<ColumnWithTasks | null>(null);
  const [deletingCol, setDeletingCol] = useState<ColumnWithTasks | null>(null);
  const [deletingTask, setDeletingTask] = useState<TaskCardItem | null>(null);
  const [editBoardOpen, setEditBoardOpen] = useState(false);
  const [editBoardTitle, setEditBoardTitle] = useState("");
  const [editBoardDesc, setEditBoardDesc] = useState("");
  const [deleteBoardOpen, setDeleteBoardOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const boardQuery = useQuery<BoardPayload>({
    queryKey: ["board", boardId],
    queryFn: async () => {
      const res = await fetch(`/api/boards/${boardId}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load board");
      }
      return res.json();
    },
    refetchInterval: isDragging ? false : 4000,
    refetchOnWindowFocus: true,
  });

  const moveTaskMutation = useMutation({
    mutationFn: async (input: {
      taskId: string;
      targetColumnId: string;
      prevPosition: number | null;
      nextPosition: number | null;
    }) => {
      const res = await fetch(`/api/tasks/${input.taskId}/move`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetColumnId: input.targetColumnId,
          prevPosition: input.prevPosition,
          nextPosition: input.nextPosition,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to move task");
      return json;
    },
    onError: (err: Error) => {
      if (snapshotRef.current) {
        queryClient.setQueryData(["board", boardId], snapshotRef.current);
      }
      toast.error(err.message);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["board-activity", boardId] });
    },
  });

  const reorderColumnsMutation = useMutation({
    mutationFn: async (columnIds: string[]) => {
      const res = await fetch(`/api/boards/${boardId}/columns/reorder`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ columnIds }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to reorder columns");
      return json;
    },
    onError: (err: Error) => {
      if (snapshotRef.current) {
        queryClient.setQueryData(["board", boardId], snapshotRef.current);
      }
      toast.error(err.message);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
    },
  });

  const addColumnMutation = useMutation({
    mutationFn: async (input: {
      title: string;
      color: BoardColorKey | null;
      wipLimit: number | null;
    }) => {
      const res = await fetch(`/api/boards/${boardId}/columns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create column");
      return json;
    },
    onSuccess: () => {
      setAddColOpen(false);
      setNewColTitle("");
      setNewColColor(null);
      setNewColWip("");
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["board-activity", boardId] });
      toast.success("Column added");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteColumnMutation = useMutation({
    mutationFn: async (columnId: string) => {
      const res = await fetch(`/api/columns/${columnId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete column");
      return json;
    },
    onSuccess: () => {
      setDeletingCol(null);
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["board-activity", boardId] });
      toast.success("Column deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateBoardMutation = useMutation({
    mutationFn: async (input: { title: string; description: string }) => {
      const res = await fetch(`/api/boards/${boardId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update board");
      return json;
    },
    onSuccess: () => {
      setEditBoardOpen(false);
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", workspaceId],
      });
      toast.success("Board updated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteBoardMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/boards/${boardId}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete board");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", workspaceId],
      });
      queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      toast.success("Board deleted");
      router.push(`/workspaces/${workspaceId}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const quickUpdateTaskMutation = useMutation({
    mutationFn: async (input: {
      taskId: string;
      priority?: TaskPriority;
      assigneeId?: string | null;
      successMessage: string;
    }) => {
      const payload: { priority?: TaskPriority; assigneeId?: string | null } =
        {};
      if (input.priority !== undefined) payload.priority = input.priority;
      if (input.assigneeId !== undefined) payload.assigneeId = input.assigneeId;

      const res = await fetch(`/api/tasks/${input.taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to update task");
      return { json, input };
    },
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ["board", boardId] });
      const previous = queryClient.getQueryData<BoardPayload>([
        "board",
        boardId,
      ]);

      if (previous) {
        const nextAssigneeUser =
          input.assigneeId === undefined
            ? undefined
            : input.assigneeId === null
              ? null
              : previous.members.find((m) => m.userId === input.assigneeId)
                  ?.user ?? null;

        queryClient.setQueryData<BoardPayload>(["board", boardId], {
          ...previous,
          columns: previous.columns.map((col) => ({
            ...col,
            tasks: col.tasks.map((task) => {
              if (task.id !== input.taskId) return task;
              return {
                ...task,
                priority: input.priority ?? task.priority,
                assigneeId:
                  input.assigneeId !== undefined
                    ? input.assigneeId
                    : task.assigneeId,
                assignee:
                  nextAssigneeUser !== undefined
                    ? nextAssigneeUser
                    : task.assignee,
              };
            }),
          })),
        });
      }

      return { previous };
    },
    onSuccess: ({ input }) => {
      toast.success(input.successMessage);
    },
    onError: (err: Error, _input, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["board", boardId], context.previous);
      }
      toast.error(err.message);
    },
    onSettled: (_data, _error, input) => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["board-activity", boardId] });
      queryClient.invalidateQueries({ queryKey: ["task", input.taskId] });
    },
  });

  const duplicateTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const res = await fetch(`/api/tasks/${taskId}/duplicate`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to duplicate task");
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["board-activity", boardId] });
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", workspaceId],
      });
      toast.success("Task duplicated");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: string) => {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to delete task");
      return taskId;
    },
    onSuccess: (deletedTaskId) => {
      setDeletingTask(null);
      if (selectedTaskId === deletedTaskId) {
        setSelectedTaskId(null);
      }
      queryClient.invalidateQueries({ queryKey: ["board", boardId] });
      queryClient.invalidateQueries({ queryKey: ["board-activity", boardId] });
      queryClient.invalidateQueries({
        queryKey: ["workspace-boards", workspaceId],
      });
      toast.success("Task deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  async function handleAddTask(columnId: string, title: string) {
    const res = await fetch(`/api/boards/${boardId}/tasks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ columnId, title }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Failed to create task");
      throw new Error(json.error);
    }
    queryClient.invalidateQueries({ queryKey: ["board", boardId] });
    queryClient.invalidateQueries({ queryKey: ["board-activity", boardId] });
    queryClient.invalidateQueries({
      queryKey: ["workspace-boards", workspaceId],
    });
  }

  async function handleRenameColumn(columnId: string, title: string) {
    const res = await fetch(`/api/columns/${columnId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Failed to rename column");
      return;
    }
    queryClient.invalidateQueries({ queryKey: ["board", boardId] });
    queryClient.invalidateQueries({ queryKey: ["board-activity", boardId] });
    toast.success("Column renamed");
  }

  const data = boardQuery.data;

  const isFiltered = Boolean(
    search.trim() ||
      assigneeFilter !== "ALL" ||
      priorityFilter !== "ALL" ||
      labelFilter !== "ALL" ||
      overdueOnly
  );
  const isDragDisabled = isFiltered || sortBy !== "manual";

  const doneColumnIds = useMemo(
    () => resolveDoneColumnIds(data?.columns ?? []),
    [data]
  );

  const displayedColumns = useMemo(() => {
    if (!data) return [];
    const queryText = search.trim().toLowerCase();

    return data.columns.map((col) => {
      const colIsDone = doneColumnIds.has(col.id);
      const filteredTasks = isFiltered
        ? col.tasks.filter((task) => {
            if (queryText) {
              const matchesText =
                task.title.toLowerCase().includes(queryText) ||
                (task.description ?? "").toLowerCase().includes(queryText);
              if (!matchesText) return false;
            }
            if (assigneeFilter === "UNASSIGNED" && task.assigneeId !== null) {
              return false;
            }
            if (
              assigneeFilter !== "ALL" &&
              assigneeFilter !== "UNASSIGNED" &&
              task.assigneeId !== assigneeFilter
            ) {
              return false;
            }
            if (priorityFilter !== "ALL" && task.priority !== priorityFilter) {
              return false;
            }
            if (
              labelFilter !== "ALL" &&
              !task.labels.some((label) => label.id === labelFilter)
            ) {
              return false;
            }
            if (overdueOnly && (colIsDone || !isOverdue(task.dueDate))) {
              return false;
            }
            return true;
          })
        : col.tasks;

      return {
        ...col,
        tasks: sortTasks(filteredTasks, sortBy),
      };
    });
  }, [
    data,
    doneColumnIds,
    isFiltered,
    search,
    assigneeFilter,
    priorityFilter,
    labelFilter,
    overdueOnly,
    sortBy,
  ]);

  const listItems = useMemo(
    () => flattenAndSortTasks(displayedColumns, sortBy),
    [displayedColumns, sortBy]
  );

  const openCreateTaskModal = useCallback(
    (columnId?: string | null, initialTitle = "", initialDueDate = "") => {
      setCreateTaskColumnId(columnId ?? data?.columns[0]?.id ?? null);
      setCreateTaskInitialTitle(initialTitle);
      setCreateTaskInitialDueDate(initialDueDate);
      setCreateTaskOpen(true);
    },
    [data]
  );

  const hasOpenOverlay = Boolean(
    selectedTaskId ||
      createTaskOpen ||
      activityOpen ||
      insightsOpen ||
      labelsDialogOpen ||
      addColOpen ||
      editingCol ||
      deletingCol ||
      deletingTask ||
      editBoardOpen ||
      deleteBoardOpen ||
      shortcutsOpen ||
      commandPaletteOpen
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const action = resolveBoardShortcut(event, {
        isEditable: isEditableTarget(event.target),
        hasOpenOverlay,
      });
      if (!action) return;

      switch (action.type) {
        case "new-task": {
          if (!data || data.columns.length === 0) return;
          event.preventDefault();
          openCreateTaskModal(data.columns[0]?.id);
          break;
        }
        case "focus-search": {
          event.preventDefault();
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
          break;
        }
        case "set-view": {
          event.preventDefault();
          setViewMode(action.view);
          break;
        }
        case "toggle-command-palette": {
          event.preventDefault();
          setCommandPaletteOpen((prev) => !prev);
          break;
        }
        case "toggle-shortcuts-help": {
          event.preventDefault();
          setShortcutsOpen((prev) => !prev);
          break;
        }
        case "escape": {
          if (
            searchInputRef.current &&
            document.activeElement === searchInputRef.current
          ) {
            searchInputRef.current.blur();
            return;
          }

          if (event.defaultPrevented || !hasOpenOverlay) return;

          // Let nested popups (dropdowns, selects, popovers) close before dismissing a modal/sheet
          const hasNestedPopup = Boolean(
            document.querySelector(
              '[data-slot="select-content"], [data-slot="dropdown-menu-content"], [data-slot="popover-content"]'
            )
          );
          if (hasNestedPopup) return;

          if (commandPaletteOpen) setCommandPaletteOpen(false);
          else if (shortcutsOpen) setShortcutsOpen(false);
          else if (deletingTask) setDeletingTask(null);
          else if (deletingCol) setDeletingCol(null);
          else if (deleteBoardOpen) setDeleteBoardOpen(false);
          else if (editBoardOpen) setEditBoardOpen(false);
          else if (editingCol) setEditingCol(null);
          else if (addColOpen) setAddColOpen(false);
          else if (labelsDialogOpen) setLabelsDialogOpen(false);
          else if (createTaskOpen) setCreateTaskOpen(false);
          else if (insightsOpen) setInsightsOpen(false);
          else if (activityOpen) setActivityOpen(false);
          else if (selectedTaskId) setSelectedTaskId(null);
          break;
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    data,
    hasOpenOverlay,
    openCreateTaskModal,
    commandPaletteOpen,
    shortcutsOpen,
    deletingTask,
    deletingCol,
    deleteBoardOpen,
    editBoardOpen,
    editingCol,
    addColOpen,
    labelsDialogOpen,
    createTaskOpen,
    insightsOpen,
    activityOpen,
    selectedTaskId,
  ]);

  const quickActions = useMemo<TaskQuickActions>(
    () => ({
      onChangePriority: (taskId, priority) => {
        const label =
          priority === "HIGH"
            ? "High"
            : priority === "MEDIUM"
              ? "Medium"
              : "Low";
        quickUpdateTaskMutation.mutate({
          taskId,
          priority,
          successMessage: `Priority set to ${label}`,
        });
      },
      onAssignToMe: (taskId, assign) => {
        if (!data) return;
        quickUpdateTaskMutation.mutate({
          taskId,
          assigneeId: assign ? data.currentUserId : null,
          successMessage: assign ? "Assigned to you" : "Unassigned from task",
        });
      },
      onDuplicateTask: (taskId) => {
        duplicateTaskMutation.mutate(taskId);
      },
      onRequestDeleteTask: (task) => {
        setDeletingTask(task);
      },
    }),
    [data, quickUpdateTaskMutation, duplicateTaskMutation]
  );

  function handleMoveTaskColumn(taskId: string, targetColumnId: string) {
    if (!data) return;
    const targetCol = data.columns.find((c) => c.id === targetColumnId);
    const lastTask = targetCol?.tasks[targetCol.tasks.length - 1];
    snapshotRef.current = structuredClone(data);
    moveTaskMutation.mutate({
      taskId,
      targetColumnId,
      prevPosition: lastTask?.position ?? null,
      nextPosition: null,
    });
  }

  function findColumnByDndId(
    columns: ColumnWithTasks[],
    dndId: string
  ): ColumnWithTasks | undefined {
    if (dndId.startsWith("col:")) {
      const colId = dndId.slice(4);
      return columns.find((c) => c.id === colId);
    }
    if (dndId.startsWith("task:")) {
      const taskId = dndId.slice(5);
      return columns.find((c) => c.tasks.some((t) => t.id === taskId));
    }
    return undefined;
  }

  function handleDragStart(event: DragStartEvent) {
    if (!data) return;
    snapshotRef.current = structuredClone(data);
    const id = String(event.active.id);
    if (id.startsWith("task:")) {
      const taskId = id.slice(5);
      const task = data.columns
        .flatMap((c) => c.tasks)
        .find((t) => t.id === taskId);
      if (task) setActiveDragTask(task);
    } else if (id.startsWith("col:")) {
      const colId = id.slice(4);
      const col = data.columns.find((c) => c.id === colId);
      if (col) setActiveDragColumn(col);
    }
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;
    const activeId = String(active.id);
    const overId = String(over.id);

    if (!activeId.startsWith("task:")) return;

    const current = queryClient.getQueryData<BoardPayload>(["board", boardId]);
    if (!current) return;

    const sourceCol = findColumnByDndId(current.columns, activeId);
    const targetCol = findColumnByDndId(current.columns, overId);

    if (!sourceCol || !targetCol || sourceCol.id === targetCol.id) {
      return;
    }

    const activeTaskId = activeId.slice(5);
    const activeTask = sourceCol.tasks.find((t) => t.id === activeTaskId);
    if (!activeTask) return;

    const nextColumns = current.columns.map((col) => {
      if (col.id === sourceCol.id) {
        return {
          ...col,
          tasks: col.tasks.filter((t) => t.id !== activeTaskId),
        };
      }
      if (col.id === targetCol.id) {
        const overIndex = overId.startsWith("task:")
          ? col.tasks.findIndex((t) => t.id === overId.slice(5))
          : col.tasks.length;
        const insertAt = overIndex >= 0 ? overIndex : col.tasks.length;
        const updatedTasks = [...col.tasks];
        updatedTasks.splice(insertAt, 0, {
          ...activeTask,
          columnId: targetCol.id,
        });
        return {
          ...col,
          tasks: updatedTasks,
        };
      }
      return col;
    });

    queryClient.setQueryData<BoardPayload>(["board", boardId], {
      ...current,
      columns: nextColumns,
    });
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    const activeId = String(active.id);
    const overId = over ? String(over.id) : null;

    setActiveDragTask(null);
    setActiveDragColumn(null);

    if (!overId) {
      if (snapshotRef.current) {
        queryClient.setQueryData(["board", boardId], snapshotRef.current);
      }
      return;
    }

    const current = queryClient.getQueryData<BoardPayload>(["board", boardId]);
    if (!current) return;

    // Column reordering
    if (activeId.startsWith("col:") && overId.startsWith("col:")) {
      const fromColId = activeId.slice(4);
      const toColId = overId.slice(4);
      if (fromColId === toColId) return;

      const oldIdx = current.columns.findIndex((c) => c.id === fromColId);
      const newIdx = current.columns.findIndex((c) => c.id === toColId);
      if (oldIdx < 0 || newIdx < 0) return;

      const reordered = arrayMove(current.columns, oldIdx, newIdx).map(
        (c, index) => ({ ...c, position: index })
      );

      queryClient.setQueryData<BoardPayload>(["board", boardId], {
        ...current,
        columns: reordered,
      });

      reorderColumnsMutation.mutate(reordered.map((c) => c.id));
      return;
    }

    // Task reordering / cross-column move
    if (activeId.startsWith("task:")) {
      const taskId = activeId.slice(5);
      const targetCol = findColumnByDndId(current.columns, activeId);
      if (!targetCol) return;

      let finalColumns = current.columns;
      const oldIdx = targetCol.tasks.findIndex((t) => t.id === taskId);

      if (overId.startsWith("task:")) {
        const overTaskId = overId.slice(5);
        const overCol = findColumnByDndId(current.columns, overId);
        if (overCol && overCol.id === targetCol.id) {
          const newIdx = targetCol.tasks.findIndex((t) => t.id === overTaskId);
          if (oldIdx >= 0 && newIdx >= 0 && oldIdx !== newIdx) {
            finalColumns = current.columns.map((c) =>
              c.id === targetCol.id
                ? { ...c, tasks: arrayMove(c.tasks, oldIdx, newIdx) }
                : c
            );
            queryClient.setQueryData<BoardPayload>(["board", boardId], {
              ...current,
              columns: finalColumns,
            });
          }
        }
      }

      const finalCol = finalColumns.find((c) => c.id === targetCol.id);
      if (!finalCol) return;
      const finalIdx = finalCol.tasks.findIndex((t) => t.id === taskId);
      if (finalIdx < 0) return;

      const prevTask = finalIdx > 0 ? finalCol.tasks[finalIdx - 1] : null;
      const nextTask =
        finalIdx < finalCol.tasks.length - 1
          ? finalCol.tasks[finalIdx + 1]
          : null;

      // Check if anything actually changed from snapshot
      const snapCol = snapshotRef.current?.columns.find((c) =>
        c.tasks.some((t) => t.id === taskId)
      );
      const snapIdx = snapCol?.tasks.findIndex((t) => t.id === taskId) ?? -1;
      if (snapCol?.id === finalCol.id && snapIdx === finalIdx) {
        return;
      }

      moveTaskMutation.mutate({
        taskId,
        targetColumnId: finalCol.id,
        prevPosition: prevTask?.position ?? null,
        nextPosition: nextTask?.position ?? null,
      });
    }
  }

  function handleDragCancel() {
    setActiveDragTask(null);
    setActiveDragColumn(null);
    if (snapshotRef.current) {
      queryClient.setQueryData(["board", boardId], snapshotRef.current);
    }
  }

  if (boardQuery.isLoading) {
    return (
      <div className="flex h-full flex-col gap-4 p-6">
        <Skeleton className="h-10 w-72" />
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[70vh] w-80 shrink-0 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (boardQuery.isError || !data) {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
        <AlertCircle className="mb-3 size-8 text-destructive" />
        <p className="font-medium">Unable to load board</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {boardQuery.error instanceof Error
            ? boardQuery.error.message
            : "Board not found or you do not have access."}
        </p>
        <Button
          variant="outline"
          className="mt-4"
          nativeButton={false}
          render={<Link href={`/workspaces/${workspaceId}`} />}
        >
          Back to Workspace
        </Button>
      </div>
    );
  }

  const canBoards = canManageBoards(data.currentUserRole);
  const canCols = canManageColumns(data.currentUserRole);
  const canLabels = canManageLabels(data.currentUserRole);

  const selectedAssigneeLabel =
    assigneeFilter === "ALL"
      ? "All Assignees"
      : assigneeFilter === "UNASSIGNED"
        ? "Unassigned"
        : data.members.find((m) => m.userId === assigneeFilter)?.user.name ??
          "Assignee";

  const isMyTasksActive = assigneeFilter === data.currentUserId;
  const myTasksCount = data.columns.reduce(
    (sum, col) =>
      sum + col.tasks.filter((t) => t.assigneeId === data.currentUserId).length,
    0
  );

  const activeFilterCount =
    (assigneeFilter !== "ALL" ? 1 : 0) +
    (priorityFilter !== "ALL" ? 1 : 0) +
    (labelFilter !== "ALL" ? 1 : 0) +
    (overdueOnly ? 1 : 0);

  const popoverFilterCount =
    (assigneeFilter !== "ALL" && !isMyTasksActive ? 1 : 0) +
    (priorityFilter !== "ALL" ? 1 : 0) +
    (labelFilter !== "ALL" ? 1 : 0) +
    (overdueOnly ? 1 : 0);

  const selectedLabelFilterObj =
    labelFilter === "ALL"
      ? null
      : data.labels.find((l) => l.id === labelFilter) ?? null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Board Header */}
      <div className="shrink-0 border-b border-border bg-background/95 px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-lg font-semibold tracking-tight">
                  {data.board.title}
                </h1>
                {canBoards && (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          aria-label="Board options"
                        />
                      }
                    >
                      <MoreHorizontal className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start">
                      <DropdownMenuItem
                        onClick={() => {
                          setEditBoardTitle(data.board.title);
                          setEditBoardDesc(data.board.description ?? "");
                          setEditBoardOpen(true);
                        }}
                      >
                        <Pencil className="mr-2 size-3.5" />
                        Edit Board
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setDeleteBoardOpen(true)}
                      >
                        <Trash2 className="mr-2 size-3.5" />
                        Delete Board
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
              {data.board.description && (
                <p className="truncate text-xs text-muted-foreground">
                  {data.board.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="Open command palette"
                    onClick={() => setCommandPaletteOpen(true)}
                  />
                }
              >
                <Command className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <span>Command Palette</span>
                <kbd
                  data-slot="kbd"
                  className="rounded bg-background/20 px-1 py-0.5 font-mono text-[10px]"
                >
                  ⌘K
                </kbd>
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label={
                      data.labels.length > 0
                        ? `Labels (${data.labels.length})`
                        : "Labels"
                    }
                    onClick={() => setLabelsDialogOpen(true)}
                  />
                }
              >
                <Tag className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {data.labels.length > 0
                  ? `Labels (${data.labels.length})`
                  : "Labels"}
              </TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="Board Insights"
                    onClick={() => setInsightsOpen(true)}
                  />
                }
              >
                <BarChart3 className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent side="bottom">Insights</TooltipContent>
            </Tooltip>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon-sm"
                    aria-label="Board Activity"
                    onClick={() => setActivityOpen(true)}
                  />
                }
              >
                <Activity className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent side="bottom">Activity</TooltipContent>
            </Tooltip>

            {canCols && (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      aria-label="Add Column"
                      onClick={() => setAddColOpen(true)}
                    />
                  }
                >
                  <Columns3 className="size-3.5" />
                </TooltipTrigger>
                <TooltipContent side="bottom">Add Column</TooltipContent>
              </Tooltip>
            )}

            <div className="mx-0.5 h-5 w-px bg-border" aria-hidden="true" />

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    size="sm"
                    disabled={data.columns.length === 0}
                    onClick={() => openCreateTaskModal(data.columns[0]?.id)}
                  />
                }
              >
                <Plus className="mr-1.5 size-3.5" />
                New Task
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <span>New Task</span>
                <kbd
                  data-slot="kbd"
                  className="rounded bg-background/20 px-1 py-0.5 font-mono text-[10px]"
                >
                  C
                </kbd>
              </TooltipContent>
            </Tooltip>
          </div>
        </div>

        {/* Search, My Tasks, Filter Popover, Sort & View Switcher */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pr-7 pl-8 text-xs"
            />
            {search ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearch("");
                  searchInputRef.current?.focus();
                }}
                className="absolute top-1/2 right-1.5 flex size-5 -translate-y-1/2 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded border border-border bg-muted px-1 font-mono text-[10px] text-muted-foreground sm:inline-block">
                /
              </kbd>
            )}
          </div>

          <Button
            type="button"
            variant={isMyTasksActive ? "secondary" : "outline"}
            size="sm"
            aria-pressed={isMyTasksActive}
            onClick={() =>
              setAssigneeFilter(isMyTasksActive ? "ALL" : data.currentUserId)
            }
            className={cn(
              "h-8 gap-1.5 text-xs",
              isMyTasksActive &&
                "border-foreground/25 bg-foreground text-background hover:bg-foreground/90 hover:text-background"
            )}
          >
            <UserCheck className="size-3.5" />
            My Tasks
            {myTasksCount > 0 && (
              <span
                className={cn(
                  "inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-medium",
                  isMyTasksActive
                    ? "bg-background/20 text-background"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {myTasksCount}
              </span>
            )}
          </Button>

          <Popover>
            <PopoverTrigger
              render={
                <Button
                  type="button"
                  variant={popoverFilterCount > 0 ? "secondary" : "outline"}
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                />
              }
            >
              <SlidersHorizontal className="size-3.5" />
              Filter
              {popoverFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-foreground px-1 text-[10px] font-medium text-background">
                  {popoverFilterCount}
                </span>
              )}
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 space-y-3 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium">Filter tasks</span>
                {activeFilterCount > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="h-6 px-1.5 text-[11px] text-muted-foreground"
                    onClick={() => {
                      setAssigneeFilter("ALL");
                      setPriorityFilter("ALL");
                      setLabelFilter("ALL");
                      setOverdueOnly(false);
                    }}
                  >
                    Reset
                  </Button>
                )}
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Assignee
                </Label>
                <Select
                  value={assigneeFilter}
                  onValueChange={(v) => v && setAssigneeFilter(v)}
                >
                  <SelectTrigger size="sm" className="w-full text-xs">
                    <SelectValue>
                      <span>{selectedAssigneeLabel}</span>
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Assignees</SelectItem>
                    <SelectItem value="UNASSIGNED">Unassigned</SelectItem>
                    {data.members.map((m) => (
                      <SelectItem key={m.userId} value={m.userId}>
                        {m.user.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Priority
                </Label>
                <Select
                  value={priorityFilter}
                  onValueChange={(v) => {
                    if (
                      v === "ALL" ||
                      v === "HIGH" ||
                      v === "MEDIUM" ||
                      v === "LOW"
                    ) {
                      setPriorityFilter(v);
                    }
                  }}
                >
                  <SelectTrigger size="sm" className="w-full text-xs">
                    <SelectValue>
                      <span>
                        {priorityFilter === "ALL"
                          ? "All Priorities"
                          : priorityFilter}
                      </span>
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Priorities</SelectItem>
                    <SelectItem value="HIGH">HIGH</SelectItem>
                    <SelectItem value="MEDIUM">MEDIUM</SelectItem>
                    <SelectItem value="LOW">LOW</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  Label
                </Label>
                <Select
                  value={labelFilter}
                  onValueChange={(v) => v && setLabelFilter(v)}
                >
                  <SelectTrigger size="sm" className="w-full text-xs">
                    <SelectValue>
                      <span className="inline-flex items-center gap-1.5 truncate">
                        {selectedLabelFilterObj && (
                          <span
                            className={cn(
                              "size-2 shrink-0 rounded-full",
                              getLabelColor(selectedLabelFilterObj.color)
                                .dotClass
                            )}
                          />
                        )}
                        <span className="truncate">
                          {selectedLabelFilterObj
                            ? selectedLabelFilterObj.name
                            : "All Labels"}
                        </span>
                      </span>
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Labels</SelectItem>
                    {data.labels.map((label) => {
                      const cfg = getLabelColor(label.color);
                      return (
                        <SelectItem key={label.id} value={label.id}>
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={cn("size-2 rounded-full", cfg.dotClass)}
                            />
                            {label.name}
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-muted-foreground">
                  Overdue only
                </span>
                <Button
                  type="button"
                  variant={overdueOnly ? "default" : "outline"}
                  size="xs"
                  className="h-6 px-2 text-[11px]"
                  aria-pressed={overdueOnly}
                  onClick={() => setOverdueOnly((v) => !v)}
                >
                  {overdueOnly ? "On" : "Off"}
                </Button>
              </div>
            </PopoverContent>
          </Popover>

          {viewMode !== "calendar" && (
            <Select
              value={sortBy}
              onValueChange={(v) => {
                if (v === "manual" || v === "priority" || v === "dueDate") {
                  setSortBy(v);
                }
              }}
            >
              <SelectTrigger
                size="sm"
                className="h-8 w-36 text-xs"
                aria-label="Sort tasks"
              >
                <ArrowUpDown className="mr-1 size-3 shrink-0 text-muted-foreground" />
                <SelectValue>
                  <span>
                    {sortBy === "manual"
                      ? "Sort: Manual"
                      : sortBy === "priority"
                        ? "Sort: Priority"
                        : "Sort: Due Date"}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="manual">Manual</SelectItem>
                <SelectItem value="priority">Priority</SelectItem>
                <SelectItem value="dueDate">Due Date</SelectItem>
              </SelectContent>
            </Select>
          )}

          {viewMode === "list" && (
            <Select
              value={listGroupBy}
              onValueChange={(v) => {
                if (
                  v === "none" ||
                  v === "status" ||
                  v === "priority" ||
                  v === "assignee"
                ) {
                  setListGroupBy(v);
                }
              }}
            >
              <SelectTrigger
                size="sm"
                className="h-8 w-36 text-xs"
                aria-label="Group tasks by"
              >
                <Layers className="mr-1 size-3 shrink-0 text-muted-foreground" />
                <SelectValue>
                  <span>
                    {listGroupBy === "none"
                      ? "Group: None"
                      : listGroupBy === "status"
                        ? "Group: Status"
                        : listGroupBy === "priority"
                          ? "Group: Priority"
                          : "Group: Assignee"}
                  </span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                <SelectItem value="status">Status</SelectItem>
                <SelectItem value="priority">Priority</SelectItem>
                <SelectItem value="assignee">Assignee</SelectItem>
              </SelectContent>
            </Select>
          )}

          {/* View Switcher & Shortcuts Help */}
          <div className="ml-auto flex items-center gap-1.5">
            <div
              role="group"
              aria-label="Board view mode"
              className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-0.5"
            >
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant={viewMode === "board" ? "secondary" : "ghost"}
                      size="xs"
                      className="h-6 gap-1 px-2 text-xs"
                      onClick={() => setViewMode("board")}
                      aria-pressed={viewMode === "board"}
                    />
                  }
                >
                  <Kanban className="size-3.5" />
                  Board
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <span>Board view</span>
                  <kbd
                    data-slot="kbd"
                    className="rounded bg-background/20 px-1 py-0.5 font-mono text-[10px]"
                  >
                    1
                  </kbd>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant={viewMode === "list" ? "secondary" : "ghost"}
                      size="xs"
                      className="h-6 gap-1 px-2 text-xs"
                      onClick={() => setViewMode("list")}
                      aria-pressed={viewMode === "list"}
                    />
                  }
                >
                  <List className="size-3.5" />
                  List
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <span>List view</span>
                  <kbd
                    data-slot="kbd"
                    className="rounded bg-background/20 px-1 py-0.5 font-mono text-[10px]"
                  >
                    2
                  </kbd>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      type="button"
                      variant={viewMode === "calendar" ? "secondary" : "ghost"}
                      size="xs"
                      className="h-6 gap-1 px-2 text-xs"
                      onClick={() => setViewMode("calendar")}
                      aria-pressed={viewMode === "calendar"}
                    />
                  }
                >
                  <CalendarDays className="size-3.5" />
                  Calendar
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <span>Calendar view</span>
                  <kbd
                    data-slot="kbd"
                    className="rounded bg-background/20 px-1 py-0.5 font-mono text-[10px]"
                  >
                    3
                  </kbd>
                </TooltipContent>
              </Tooltip>
            </div>

            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    className="size-7 text-muted-foreground hover:text-foreground"
                    aria-label="Keyboard shortcuts"
                    onClick={() => setShortcutsOpen(true)}
                  />
                }
              >
                <Keyboard className="size-3.5" />
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <span>Keyboard shortcuts</span>
                <kbd
                  data-slot="kbd"
                  className="rounded bg-background/20 px-1 py-0.5 font-mono text-[10px]"
                >
                  ?
                </kbd>
              </TooltipContent>
            </Tooltip>
          </div>
        </div>

        {/* Active Filters & DnD Status Row */}
        {(isFiltered || (viewMode === "board" && isDragDisabled)) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
            {assigneeFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => setAssigneeFilter("ALL")}
                className="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-muted/60 px-2 text-[11px] text-foreground transition-colors hover:bg-muted"
              >
                <span>{selectedAssigneeLabel}</span>
                <X className="size-3 text-muted-foreground" />
              </button>
            )}
            {priorityFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => setPriorityFilter("ALL")}
                className="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-muted/60 px-2 text-[11px] text-foreground transition-colors hover:bg-muted"
              >
                <span>Priority: {priorityFilter}</span>
                <X className="size-3 text-muted-foreground" />
              </button>
            )}
            {selectedLabelFilterObj && (
              <button
                type="button"
                onClick={() => setLabelFilter("ALL")}
                className="inline-flex h-6 items-center gap-1.5 rounded-md border border-border bg-muted/60 px-2 text-[11px] text-foreground transition-colors hover:bg-muted"
              >
                <span
                  className={cn(
                    "size-2 rounded-full",
                    getLabelColor(selectedLabelFilterObj.color).dotClass
                  )}
                />
                <span>{selectedLabelFilterObj.name}</span>
                <X className="size-3 text-muted-foreground" />
              </button>
            )}
            {overdueOnly && (
              <button
                type="button"
                onClick={() => setOverdueOnly(false)}
                className="inline-flex h-6 items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 text-[11px] text-rose-600 transition-colors hover:bg-rose-500/15 dark:text-rose-400"
              >
                <span>Overdue</span>
                <X className="size-3" />
              </button>
            )}

            {isFiltered && (
              <Button
                type="button"
                variant="ghost"
                size="xs"
                className="h-6 px-1.5 text-[11px] text-muted-foreground"
                onClick={() => {
                  setSearch("");
                  setAssigneeFilter("ALL");
                  setPriorityFilter("ALL");
                  setLabelFilter("ALL");
                  setOverdueOnly(false);
                }}
              >
                <FilterX className="mr-1 size-3" />
                Clear all
              </Button>
            )}

            {viewMode === "board" && isDragDisabled && (
              <span className="ml-auto text-[11px] text-muted-foreground">
                Drag-and-drop paused while{" "}
                {isFiltered && sortBy !== "manual"
                  ? "filters and sorting are active"
                  : isFiltered
                    ? "filters are active"
                    : "sorting is active"}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Board, List, or Calendar Canvas */}
      {viewMode === "calendar" ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <BoardCalendarView
            items={listItems}
            columns={data.columns}
            doneColumnIds={doneColumnIds}
            isFiltered={isFiltered}
            onSelectTask={(taskId) => setSelectedTaskId(taskId)}
            onCreateTaskForDate={(dateKey) =>
              openCreateTaskModal(data.columns[0]?.id, "", dateKey)
            }
          />
        </div>
      ) : viewMode === "list" ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <BoardListView
            items={listItems}
            columns={data.columns}
            doneColumnIds={doneColumnIds}
            currentUserId={data.currentUserId}
            currentUserRole={data.currentUserRole}
            isFiltered={isFiltered}
            groupBy={listGroupBy}
            quickActions={quickActions}
            onSelectTask={(taskId) => setSelectedTaskId(taskId)}
            onMoveTaskColumn={handleMoveTaskColumn}
            onOpenNewTask={() => openCreateTaskModal(data.columns[0]?.id)}
          />
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-x-auto overflow-y-hidden p-4 sm:p-6">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          >
            <div className="flex h-full items-start gap-4">
              <SortableContext
                items={displayedColumns.map((c) => `col:${c.id}`)}
                strategy={horizontalListSortingStrategy}
              >
                {displayedColumns.map((column) => {
                  const totalTaskCount =
                    data.columns.find((c) => c.id === column.id)?.tasks
                      .length ?? column.tasks.length;
                  return (
                    <KanbanColumn
                      key={column.id}
                      column={column}
                      totalTaskCount={totalTaskCount}
                      isDoneColumn={doneColumnIds.has(column.id)}
                      currentUserId={data.currentUserId}
                      currentUserRole={data.currentUserRole}
                      canManageColumns={canCols}
                      isFiltered={isFiltered}
                      isDragDisabled={isDragDisabled}
                      quickActions={quickActions}
                      onSelectTask={(taskId) => setSelectedTaskId(taskId)}
                      onAddTask={handleAddTask}
                      onOpenCreateTaskModal={openCreateTaskModal}
                      onRenameColumn={handleRenameColumn}
                      onOpenColumnSettings={(col) => setEditingCol(col)}
                      onRequestDeleteColumn={(col) => setDeletingCol(col)}
                    />
                  );
                })}
              </SortableContext>

              {canCols && (
                <button
                  type="button"
                  onClick={() => setAddColOpen(true)}
                  className="flex h-12 w-72 shrink-0 items-center justify-center gap-2 rounded-xl border border-dashed border-border text-sm text-muted-foreground transition-colors hover:border-foreground/30 hover:bg-muted/30 hover:text-foreground"
                >
                  <Plus className="size-4" />
                  Add Column
                </button>
              )}
            </div>

            <DragOverlay>
              {activeDragTask ? (
                <TaskCard
                  task={activeDragTask}
                  isDoneColumn={doneColumnIds.has(activeDragTask.columnId)}
                  onSelect={() => {}}
                  isOverlay
                />
              ) : activeDragColumn ? (
                <div className="w-80 rounded-xl border border-border bg-card p-3 shadow-lg ring-1 ring-foreground/15">
                  <p className="text-sm font-medium">{activeDragColumn.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {activeDragColumn.tasks.length} tasks
                  </p>
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        </div>
      )}

      {/* Full Create Task Dialog */}
      <CreateTaskDialog
        open={createTaskOpen}
        onOpenChange={setCreateTaskOpen}
        boardId={boardId}
        workspaceId={workspaceId}
        columns={data.columns}
        members={data.members}
        labels={data.labels}
        defaultColumnId={createTaskColumnId}
        initialTitle={createTaskInitialTitle}
        initialDueDate={createTaskInitialDueDate}
      />

      {/* Board Insights / Analytics Dialog */}
      <BoardInsightsDialog
        open={insightsOpen}
        onOpenChange={setInsightsOpen}
        boardTitle={data.board.title}
        columns={data.columns}
        members={data.members}
      />

      {/* Manage Labels Dialog */}
      <ManageLabelsDialog
        open={labelsDialogOpen}
        onOpenChange={setLabelsDialogOpen}
        boardId={boardId}
        labels={data.labels}
        canManage={canLabels}
      />

      {/* Column Settings Dialog */}
      <ColumnSettingsDialog
        column={editingCol}
        boardId={boardId}
        onClose={() => setEditingCol(null)}
      />

      {/* Task Detail Sheet */}
      <TaskDetailSheet
        taskId={selectedTaskId}
        boardId={boardId}
        columns={data.columns}
        members={data.members}
        boardLabels={data.labels}
        currentUserId={data.currentUserId}
        currentUserRole={data.currentUserRole}
        onClose={handleCloseTaskSheet}
      />

      {/* Board Activity Sheet */}
      <BoardActivitySheet
        boardId={boardId}
        open={activityOpen}
        onOpenChange={setActivityOpen}
        onSelectTask={(taskId) => setSelectedTaskId(taskId)}
      />

      {/* Add Column Dialog */}
      <Dialog open={addColOpen} onOpenChange={setAddColOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Column</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newColTitle.trim()) return;
              let parsedWip: number | null = null;
              if (newColWip.trim().length > 0) {
                const n = Number(newColWip.trim());
                if (!Number.isInteger(n) || n < 1 || n > 999) {
                  toast.error(
                    "WIP limit must be a whole number between 1 and 999"
                  );
                  return;
                }
                parsedWip = n;
              }
              addColumnMutation.mutate({
                title: newColTitle.trim(),
                color: newColColor,
                wipLimit: parsedWip,
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="new-col-title">Column Title</Label>
              <Input
                id="new-col-title"
                placeholder="e.g. QA Testing"
                value={newColTitle}
                onChange={(e) => setNewColTitle(e.target.value)}
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label>Header Color (Optional)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setNewColColor(null)}
                  className={cn(
                    "flex h-7 items-center rounded-md border px-2 text-xs transition-colors",
                    newColColor === null
                      ? "border-foreground bg-muted font-medium"
                      : "border-border text-muted-foreground hover:bg-muted/50"
                  )}
                >
                  None
                </button>
                {BOARD_COLOR_LIST.map((item) => {
                  const selected = newColColor === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setNewColColor(item.key)}
                      title={item.label}
                      aria-label={`Select ${item.label} color`}
                      aria-pressed={selected}
                      className={cn(
                        "flex size-7 items-center justify-center rounded-full transition-transform hover:scale-105",
                        item.dotClass,
                        selected &&
                          "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                      )}
                    >
                      {selected && <Check className="size-3.5 text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="new-col-wip">WIP Limit (Optional)</Label>
              <Input
                id="new-col-wip"
                type="number"
                min={1}
                max={999}
                placeholder="No limit"
                value={newColWip}
                onChange={(e) => setNewColWip(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAddColOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={addColumnMutation.isPending || !newColTitle.trim()}
              >
                {addColumnMutation.isPending ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : null}
                Add Column
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Column AlertDialog */}
      <AlertDialog
        open={Boolean(deletingCol)}
        onOpenChange={(open) => !open && setDeletingCol(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete column?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete &quot;{deletingCol?.title}&quot; and
              all {deletingCol?.tasks.length ?? 0} tasks inside it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                deletingCol && deleteColumnMutation.mutate(deletingCol.id)
              }
            >
              Delete Column
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Edit Board Dialog */}
      <Dialog open={editBoardOpen} onOpenChange={setEditBoardOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Board</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (editBoardTitle.trim().length < 2) {
                toast.error("Board title must be at least 2 characters");
                return;
              }
              updateBoardMutation.mutate({
                title: editBoardTitle.trim(),
                description: editBoardDesc.trim(),
              });
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="board-edit-title">Title</Label>
              <Input
                id="board-edit-title"
                value={editBoardTitle}
                onChange={(e) => setEditBoardTitle(e.target.value)}
                autoFocus
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="board-edit-desc">Description</Label>
              <Textarea
                id="board-edit-desc"
                rows={3}
                value={editBoardDesc}
                onChange={(e) => setEditBoardDesc(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditBoardOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={updateBoardMutation.isPending}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Task AlertDialog (from Quick Card Menu) */}
      <AlertDialog
        open={Boolean(deletingTask)}
        onOpenChange={(open) => !open && setDeletingTask(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete task?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete &quot;{deletingTask?.title}&quot; and
              all of its subtasks and comments.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() =>
                deletingTask && deleteTaskMutation.mutate(deletingTask.id)
              }
            >
              Delete Task
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Command Palette (⌘K / Ctrl+K) */}
      <CommandPaletteDialog
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        workspaceId={workspaceId}
        currentBoardId={boardId}
        columns={data.columns}
        viewMode={viewMode}
        isMyTasksActive={isMyTasksActive}
        onSelectTask={(taskId) => setSelectedTaskId(taskId)}
        onNewTask={() => openCreateTaskModal(data.columns[0]?.id)}
        onSetViewMode={(mode) => setViewMode(mode)}
        onToggleMyTasks={() =>
          setAssigneeFilter(isMyTasksActive ? "ALL" : data.currentUserId)
        }
        onOpenActivity={() => setActivityOpen(true)}
        onOpenInsights={() => setInsightsOpen(true)}
        onOpenLabels={() => setLabelsDialogOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      {/* Keyboard Shortcuts Dialog */}
      <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Keyboard className="size-4" />
              Keyboard Shortcuts
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-1 text-xs">
            {[
              { keys: ["⌘K", "Ctrl+K"], label: "Open command palette" },
              { keys: ["C"], label: "Create new task" },
              { keys: ["/"], label: "Focus search input" },
              { keys: ["1"], label: "Switch to Board view" },
              { keys: ["2"], label: "Switch to List view" },
              { keys: ["3"], label: "Switch to Calendar view" },
              { keys: ["?"], label: "Toggle shortcuts help" },
              { keys: ["Esc"], label: "Close modal / blur search" },
            ].map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between border-b border-border/50 py-1.5 last:border-b-0"
              >
                <span className="text-muted-foreground">{item.label}</span>
                <div className="flex items-center gap-1">
                  {item.keys.map((k) => (
                    <kbd
                      key={k}
                      className="inline-flex min-w-6 items-center justify-center rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground"
                    >
                      {k}
                    </kbd>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShortcutsOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Board AlertDialog */}
      <AlertDialog open={deleteBoardOpen} onOpenChange={setDeleteBoardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &quot;{data.board.title}&quot;?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this board and all of its columns,
              tasks, comments, and activity logs.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => deleteBoardMutation.mutate()}
            >
              Delete Board
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
