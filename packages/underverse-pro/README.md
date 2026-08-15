# @underverse-ui/pro

Restricted-access package for Underverse UI Pro components and entitlement gates.

This package is **UNLICENSED** and is not offered under MIT. Installation and use require both an active paid subscription and separately approved commercial terms. No commercial license terms are created by this repository configuration.

The existing public `@underverse-ui/underverse@2.0.23` release remains governed by the license that accompanied that release. Publishing this package cannot retroactively change those rights.

## Install

The npm user must be an approved member of the `@underverse-ui:pro-customers` team. Authentication stays in the user's local or CI npm configuration and must never be committed:

```ini
@underverse-ui:registry=https://registry.npmjs.org/
//registry.npmjs.org/:_authToken=${NPM_TOKEN}
```

```bash
npm install @underverse-ui/pro
```

## Runtime entitlement gate

```tsx
import { ProLicense } from "@underverse-ui/pro";

export function App({ licenseKey }: { licenseKey: string }) {
  return (
    <ProLicense.Provider
      licenseKey={licenseKey}
      endpoint="https://underverse-ui.com/api/pro/license/verify"
    >
      <ProLicense.Feature feature="data-table-pro" pending="Checking…" fallback="Upgrade required">
        <YourProComponent />
      </ProLicense.Feature>
    </ProLicense.Provider>
  );
}
```

Only origins listed in the server's `PRO_ALLOWED_ORIGINS` may call a cross-origin verification endpoint.

## Pro modules

Existing MIT functionality remains in `@underverse-ui/underverse`. These new modules compose with it without removing or changing the Free APIs.

### DataTable Pro

```tsx
import { DataTable } from "@underverse-ui/underverse";
import { ProDataTable, useProDataTable } from "@underverse-ui/pro/data-table";

function OrdersTable() {
  const { state, actions } = useProDataTable<Order>();
  return <DataTable data={state.rows} total={state.total} columns={columns} onQueryChange={actions.setQuery} />;
}

<ProDataTable.Provider
  dataSource={(query, { signal }) => fetchOrders(query, signal)}
  groupBy={[{ key: "region", getValue: (order) => order.region }]}
>
  <OrdersTable />
</ProDataTable.Provider>;
```

The module also exports `groupDataTableRows`, `createDataTableCsv`, and `downloadDataTableCsv`. CSV formula injection protection is enabled by default.

### UEditor Pro

```tsx
import UEditor from "@underverse-ui/underverse/ueditor";
import {
  createBroadcastChannelCollaborationAdapter,
  createMemoryUEditorVersionStore,
  ProUEditor,
  useProUEditor,
} from "@underverse-ui/pro/ueditor";

const versionStore = createMemoryUEditorVersionStore();
const collaboration = createBroadcastChannelCollaborationAdapter({
  collaborator: { name: "Demo user" },
});

function CollaborativeEditor() {
  const { meta } = useProUEditor();
  return <UEditor {...meta.binding} />;
}

<ProUEditor.Provider
  documentId="proposal-42"
  versionStore={versionStore}
  collaboration={collaboration}
>
  <CollaborativeEditor />
</ProUEditor.Provider>;
```

Mount it inside `ProUEditor.Provider` with a production `versionStore` and `collaboration` adapter. `createMemoryUEditorVersionStore` and `createBroadcastChannelCollaborationAdapter` are provided for tests, demos, and same-origin browser tabs; they are not a persistent multi-user backend.

### CalendarTimeline Pro

`analyzeResourcePlan` calculates capacity utilization, over-capacity resources, conflicts, and events assigned to unknown resources. `recommendResources` filters disabled/unavailable/full resources and ranks the remaining candidates. `ProCalendarTimeline.Provider` exposes the same analysis through a compound context API.

```ts
import { analyzeResourcePlan } from "@underverse-ui/pro/calendar-timeline";

const plan = analyzeResourcePlan({
  resources,
  events,
  capacities: [{ resourceId: "designer-1", capacityMinutes: 480, maxConcurrent: 1 }],
  range: { start: rangeStart, end: rangeEnd },
});
```

## Owner operations

Run these only after the npm organization, paid private-package capability, customer membership, and commercial agreement are confirmed:

```bash
npm run access -- setup --dry-run
npm run access -- grant customer-npm-username --dry-run
npm run access -- revoke customer-npm-username --dry-run
```

Remove `--dry-run` to change npm team access. A customer generally must first accept an invitation to the npm organization before they can be added to its team.

The first restricted publish must be performed manually by an owner with 2FA because npm can configure Trusted Publisher only after the package exists. Future publishing is manual through the protected `Publish Underverse Pro Package` GitHub Actions workflow. It always uses restricted access and contains no hard-coded npm token.
