"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import type {
  ProUEditorCollaborationConnection,
  ProUEditorContextValue,
  ProUEditorProviderProps,
  ProUEditorSaveVersionInput,
  ProUEditorVersion,
} from "./types";

type ConnectionSnapshot = {
  documentId: string;
  ready: boolean;
  error: Error | null;
};

const ProUEditorContext = createContext<ProUEditorContextValue | null>(null);

function createVersionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `version-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function ProUEditorProvider({
  children,
  documentId,
  initialHtml = "",
  clientId: providedClientId,
  collaboration,
  versionStore,
}: ProUEditorProviderProps) {
  const clientIdRef = useRef(providedClientId ?? createVersionId());
  const [html, setHtml] = useState(initialHtml);
  const htmlRef = useRef(html);
  const [versions, setVersions] = useState<ProUEditorVersion[]>([]);
  const [collaborators, setCollaborators] = useState<ProUEditorContextValue["state"]["collaborators"]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [connection, setConnection] = useState<ConnectionSnapshot | null>(null);
  const [actionError, setActionError] = useState<Error | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let activeConnection: ProUEditorCollaborationConnection | void;

    const versionsPromise = versionStore.list(documentId).then((nextVersions) => {
      if (!controller.signal.aborted) setVersions(nextVersions);
    });
    const connectionPromise = collaboration
      ? collaboration
          .connect({
            documentId,
            clientId: clientIdRef.current,
            signal: controller.signal,
            onRemoteChange(change) {
              if (
                change.documentId !== documentId ||
                change.clientId === clientIdRef.current ||
                controller.signal.aborted
              ) {
                return;
              }
              htmlRef.current = change.html;
              setHtml(change.html);
              setIsDirty(true);
            },
            onPresenceChange(nextCollaborators) {
              if (!controller.signal.aborted) setCollaborators([...nextCollaborators]);
            },
          })
          .then((nextConnection) => {
            if (controller.signal.aborted) void nextConnection?.disconnect();
            else activeConnection = nextConnection;
          })
      : Promise.resolve();

    void Promise.all([versionsPromise, connectionPromise]).then(
      () => {
        if (!controller.signal.aborted) {
          setConnection({ documentId, ready: true, error: null });
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setConnection({
            documentId,
            ready: false,
            error: error instanceof Error ? error : new Error("UEditor Pro could not connect."),
          });
        }
      },
    );

    return () => {
      controller.abort();
      void activeConnection?.disconnect();
    };
  }, [collaboration, documentId, versionStore]);

  const updateHtml = useCallback(
    (nextHtml: string) => {
      htmlRef.current = nextHtml;
      setHtml(nextHtml);
      setIsDirty(true);
      setActionError(null);
      if (collaboration) {
        void Promise.resolve(
          collaboration.publish({
            documentId,
            html: nextHtml,
            clientId: clientIdRef.current,
          }),
        ).catch((error: unknown) => {
          setActionError(
            error instanceof Error ? error : new Error("UEditor Pro could not publish the update."),
          );
        });
      }
    },
    [collaboration, documentId],
  );

  const refreshVersions = useCallback(async () => {
    const nextVersions = await versionStore.list(documentId);
    setVersions(nextVersions);
  }, [documentId, versionStore]);

  const saveVersion = useCallback(
    async (input: ProUEditorSaveVersionInput = {}) => {
      const version = await versionStore.save({
        id: createVersionId(),
        documentId,
        html: htmlRef.current,
        createdAt: new Date().toISOString(),
        authorId: input.authorId,
        label: input.label,
      });
      setVersions((current) =>
        [version, ...current.filter((candidate) => candidate.id !== version.id)].sort((left, right) =>
          right.createdAt.localeCompare(left.createdAt),
        ),
      );
      setIsDirty(false);
      return version;
    },
    [documentId, versionStore],
  );

  const restoreVersion = useCallback(
    async (versionId: string) => {
      const version = versions.find((candidate) => candidate.id === versionId);
      if (!version) throw new Error(`UEditor Pro version ${versionId} was not found.`);
      updateHtml(version.html);
      setIsDirty(true);
    },
    [updateHtml, versions],
  );

  const error = actionError ?? (connection?.documentId === documentId ? connection.error : null);
  const status = error
    ? "error"
    : connection?.documentId === documentId && connection.ready
      ? "ready"
      : "connecting";
  const binding = useMemo(() => ({ content: html, onHtmlChange: updateHtml }), [html, updateHtml]);
  const value = useMemo<ProUEditorContextValue>(
    () => ({
      state: { documentId, html, versions, collaborators, status, isDirty },
      actions: { updateHtml, saveVersion, restoreVersion, refreshVersions },
      meta: { binding, error },
    }),
    [
      binding,
      collaborators,
      documentId,
      error,
      html,
      isDirty,
      refreshVersions,
      restoreVersion,
      saveVersion,
      status,
      updateHtml,
      versions,
    ],
  );

  return <ProUEditorContext.Provider value={value}>{children}</ProUEditorContext.Provider>;
}

export function useProUEditor(): ProUEditorContextValue {
  const value = useContext(ProUEditorContext);
  if (!value) throw new Error("useProUEditor must be used inside ProUEditor.Provider.");
  return value;
}

export const ProUEditor = {
  Provider: ProUEditorProvider,
};
