import type { ReactNode } from "react";

export type ProUEditorCollaborator = {
  id: string;
  name: string;
  color?: string;
  meta?: Record<string, unknown>;
};

export type ProUEditorRemoteChange = {
  documentId: string;
  html: string;
  clientId?: string;
};

export type ProUEditorCollaborationConnection = {
  disconnect: () => void | Promise<void>;
};

export type ProUEditorCollaborationAdapter = {
  connect: (context: {
    documentId: string;
    clientId: string;
    signal: AbortSignal;
    onRemoteChange: (change: ProUEditorRemoteChange) => void;
    onPresenceChange: (collaborators: ProUEditorCollaborator[]) => void;
  }) => Promise<ProUEditorCollaborationConnection | void>;
  publish: (change: Required<Pick<ProUEditorRemoteChange, "documentId" | "html" | "clientId">>) =>
    | void
    | Promise<void>;
};

export type ProUEditorVersion = {
  id: string;
  documentId: string;
  html: string;
  createdAt: string;
  authorId?: string;
  label?: string;
};

export type ProUEditorVersionStore = {
  list: (documentId: string) => Promise<ProUEditorVersion[]>;
  save: (version: ProUEditorVersion) => Promise<ProUEditorVersion>;
};

export type ProUEditorStatus = "connecting" | "ready" | "error";

export type ProUEditorState = {
  documentId: string;
  html: string;
  versions: ProUEditorVersion[];
  collaborators: ProUEditorCollaborator[];
  status: ProUEditorStatus;
  isDirty: boolean;
};

export type ProUEditorBinding = {
  content: string;
  onHtmlChange: (html: string) => void;
};

export type ProUEditorSaveVersionInput = {
  label?: string;
  authorId?: string;
};

export type ProUEditorActions = {
  updateHtml: (html: string) => void;
  saveVersion: (input?: ProUEditorSaveVersionInput) => Promise<ProUEditorVersion>;
  restoreVersion: (versionId: string) => Promise<void>;
  refreshVersions: () => Promise<void>;
};

export type ProUEditorMeta = {
  binding: ProUEditorBinding;
  error: Error | null;
};

export type ProUEditorContextValue = {
  state: ProUEditorState;
  actions: ProUEditorActions;
  meta: ProUEditorMeta;
};

export type ProUEditorProviderProps = {
  children: ReactNode;
  documentId: string;
  initialHtml?: string;
  clientId?: string;
  collaboration?: ProUEditorCollaborationAdapter;
  versionStore: ProUEditorVersionStore;
};
