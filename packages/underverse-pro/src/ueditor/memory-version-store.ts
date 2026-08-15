import type { ProUEditorVersion, ProUEditorVersionStore } from "./types";

export function createMemoryUEditorVersionStore(
  initialVersions: readonly ProUEditorVersion[] = [],
): ProUEditorVersionStore {
  const versionsByDocument = new Map<string, ProUEditorVersion[]>();
  for (const version of initialVersions) {
    const versions = versionsByDocument.get(version.documentId) ?? [];
    versionsByDocument.set(version.documentId, [...versions, { ...version }]);
  }

  return {
    async list(documentId) {
      return (versionsByDocument.get(documentId) ?? [])
        .map((version) => ({ ...version }))
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
    },
    async save(version) {
      const saved = { ...version };
      const versions = versionsByDocument.get(version.documentId) ?? [];
      versionsByDocument.set(version.documentId, [...versions, saved]);
      return { ...saved };
    },
  };
}
