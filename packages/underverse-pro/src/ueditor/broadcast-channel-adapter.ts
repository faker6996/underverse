import type {
  ProUEditorCollaborationAdapter,
  ProUEditorCollaborator,
  ProUEditorRemoteChange,
} from "./types";

type BroadcastMessage =
  | { kind: "update"; change: ProUEditorRemoteChange }
  | { kind: "presence"; documentId: string; collaborator: ProUEditorCollaborator }
  | { kind: "leave"; documentId: string; collaboratorId: string };

export type BroadcastChannelCollaborationOptions = {
  channelPrefix?: string;
  collaborator: Omit<ProUEditorCollaborator, "id">;
};

export function createBroadcastChannelCollaborationAdapter({
  channelPrefix = "underverse-pro-ueditor",
  collaborator,
}: BroadcastChannelCollaborationOptions): ProUEditorCollaborationAdapter {
  const channels = new Map<string, BroadcastChannel>();

  return {
    async connect({
      documentId,
      clientId,
      signal,
      onRemoteChange,
      onPresenceChange,
    }) {
      if (typeof BroadcastChannel === "undefined") {
        throw new Error("BroadcastChannel is not available in this environment.");
      }

      const channel = new BroadcastChannel(`${channelPrefix}:${documentId}`);
      const collaborators = new Map<string, ProUEditorCollaborator>();
      const localCollaborator = { ...collaborator, id: clientId };
      channels.set(documentId, channel);

      channel.onmessage = (event: MessageEvent<BroadcastMessage>) => {
        const message = event.data;
        if (!message) return;
        if (message.kind === "update") {
          if (message.change.documentId !== documentId) return;
          onRemoteChange(message.change);
          return;
        }
        if (message.documentId !== documentId) return;
        if (message.kind === "presence") {
          const isNewCollaborator = !collaborators.has(message.collaborator.id);
          collaborators.set(message.collaborator.id, message.collaborator);
          if (isNewCollaborator) {
            channel.postMessage({
              kind: "presence",
              documentId,
              collaborator: localCollaborator,
            } satisfies BroadcastMessage);
          }
        } else {
          collaborators.delete(message.collaboratorId);
        }
        onPresenceChange([...collaborators.values()]);
      };
      channel.postMessage({
        kind: "presence",
        documentId,
        collaborator: localCollaborator,
      } satisfies BroadcastMessage);

      let disconnected = false;
      const disconnect = () => {
        if (disconnected) return;
        disconnected = true;
        channel.postMessage({
          kind: "leave",
          documentId,
          collaboratorId: clientId,
        } satisfies BroadcastMessage);
        channel.close();
        if (channels.get(documentId) === channel) channels.delete(documentId);
      };
      signal.addEventListener("abort", disconnect, { once: true });
      return { disconnect };
    },
    publish(change) {
      const channel = channels.get(change.documentId);
      if (!channel) throw new Error(`No collaboration connection exists for ${change.documentId}.`);
      channel.postMessage({ kind: "update", change } satisfies BroadcastMessage);
    },
  };
}
