import type {
  ActivityAction,
  InvitationStatus,
  NotificationType,
  TaskPriority,
  WorkspaceRole,
} from "@/generated/prisma/enums";

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

export interface WorkspaceSummary {
  id: string;
  name: string;
  role: WorkspaceRole;
  joinedAt: string;
  createdAt: string;
  updatedAt: string;
  memberCount: number;
  boardCount: number;
}

export interface WorkspaceMemberItem {
  id: string;
  userId: string;
  role: WorkspaceRole;
  joinedAt?: string;
  user: UserSummary;
}

export interface WorkspaceInvitationItem {
  id: string;
  email: string | null;
  token: string;
  role: WorkspaceRole;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  invitedBy: {
    id: string;
    name: string;
  };
}

export interface PendingUserInvitation {
  id: string;
  token: string;
  role: WorkspaceRole;
  expiresAt: string;
  workspace: {
    id: string;
    name: string;
  };
  invitedBy: {
    id: string;
    name: string;
    email: string;
  };
}

export interface BoardSummary {
  id: string;
  workspaceId: string;
  title: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  columnCount: number;
  taskCount: number;
  completedTaskCount: number;
}

export interface WorkspaceStats {
  boardCount: number;
  totalTasks: number;
  completedTasks: number;
  myAssignedTasks: number;
  overdueTasks: number;
  memberCount: number;
}

export interface WorkspaceMyTaskItem {
  id: string;
  title: string;
  priority: TaskPriority;
  dueDate: string | null;
  updatedAt: string;
  board: {
    id: string;
    title: string;
  };
  column: {
    id: string;
    title: string;
    color: string | null;
  };
  subtaskSummary: SubtaskSummary;
  labels: BoardLabelItem[];
}

export interface WorkspaceActivityItem {
  id: string;
  boardId: string;
  taskId: string | null;
  actorId: string;
  action: ActivityAction;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: UserSummary;
  board: {
    id: string;
    title: string;
  };
  task: {
    id: string;
    title: string;
  } | null;
}

export interface WorkspaceOverviewPayload {
  stats: WorkspaceStats;
  myTasks: WorkspaceMyTaskItem[];
  recentActivities: WorkspaceActivityItem[];
}

export interface BoardLabelItem {
  id: string;
  boardId: string;
  name: string;
  color: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubtaskItem {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface SubtaskSummary {
  total: number;
  completed: number;
}

export interface TaskCardItem {
  id: string;
  columnId: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  position: number;
  dueDate: string | null;
  assigneeId: string | null;
  creatorId: string;
  createdAt: string;
  updatedAt: string;
  assignee: UserSummary | null;
  creator: UserSummary;
  labels: BoardLabelItem[];
  subtaskSummary: SubtaskSummary;
  _count: {
    comments: number;
  };
}

export interface ColumnWithTasks {
  id: string;
  boardId: string;
  title: string;
  position: number;
  color: string | null;
  wipLimit: number | null;
  createdAt: string;
  updatedAt: string;
  tasks: TaskCardItem[];
}

export interface BoardPayload {
  board: {
    id: string;
    workspaceId: string;
    title: string;
    description: string | null;
    createdAt: string;
    updatedAt: string;
  };
  currentUserId: string;
  currentUserRole: WorkspaceRole;
  members: WorkspaceMemberItem[];
  labels: BoardLabelItem[];
  columns: ColumnWithTasks[];
}

export interface CommentItem {
  id: string;
  taskId: string;
  authorId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author: UserSummary;
}

export interface ActivityLogItem {
  id: string;
  boardId: string;
  taskId: string | null;
  actorId: string;
  action: ActivityAction;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: UserSummary;
  task?: {
    id: string;
    title: string;
  } | null;
}

export interface TaskDetailPayload {
  id: string;
  columnId: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  position: number;
  dueDate: string | null;
  assigneeId: string | null;
  creatorId: string;
  createdAt: string;
  updatedAt: string;
  column: {
    id: string;
    title: string;
    boardId: string;
  };
  assignee: UserSummary | null;
  creator: UserSummary;
  labels: BoardLabelItem[];
  subtasks: SubtaskItem[];
  comments: CommentItem[];
  activities: ActivityLogItem[];
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  workspaceId: string;
  boardId: string | null;
  taskId: string | null;
  commentId: string | null;
  invitationId: string | null;
  type: NotificationType;
  title: string;
  body: string | null;
  readAt: string | null;
  createdAt: string;
  actor: UserSummary;
  workspace: {
    id: string;
    name: string;
  };
  board: {
    id: string;
    title: string;
  } | null;
  task: {
    id: string;
    title: string;
  } | null;
  invitation: {
    id: string;
    token: string;
    status: InvitationStatus;
    role: WorkspaceRole;
    expiresAt: string;
  } | null;
}

export interface NotificationsPayload {
  notifications: NotificationItem[];
  unreadCount: number;
}
