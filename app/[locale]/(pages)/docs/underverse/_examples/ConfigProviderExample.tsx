"use client";

import { useState } from "react";
import {
  UnderverseConfigProvider,
  BORDER_MODE_PRESETS,
  type BorderModePreset,
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  CategoryTreeSelect,
  Checkbox,
  ColorPicker,
  Combobox,
  DateTimePicker,
  DropdownMenu,
  DropdownMenuItem,
  Input,
  Modal,
  Pagination,
  Progress,
  RadioGroup,
  RadioGroupItem,
  Slider,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
} from "@underverse-ui/underverse";
import CodeBlock from "../_components/CodeBlock";
import { useTranslations } from "next-intl";
import { PropsDocsTable, type PropsRow } from "./PropsDocsTabPattern";

export default function ConfigProviderExample() {
  const t = useTranslations("DocsUnderverse");
  const [activePreset, setActivePreset] = useState<BorderModePreset>("smooth");
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(true);
  const [switched, setSwitched] = useState(true);
  const [sliderVal, setSliderVal] = useState(65);
  const [page, setPage] = useState(2);

  const code = `import {
  UnderverseConfigProvider,
  Alert, Badge, Button, Card, Checkbox, Combobox,
  DateTimePicker, DropdownMenu, DropdownMenuItem,
  Input, Modal, Pagination, Progress, Slider, Switch, Table, Tabs
} from "@underverse-ui/underverse";

function App() {
  return (
    <UnderverseConfigProvider
      config={{
        // One global setting scales every component proportionally:
        // "none" | "sharp" | "smooth" | "pill" (or Tailwind "sm".."full")
        borderMode: "${activePreset}",
      }}
    >
      {/* Controls, panels, badges, alerts, overlays, tables, pickers all follow "${activePreset}" */}
      <Card title="Profile Settings">
        <Input placeholder="Full name" />
        <Checkbox label="Receive updates" defaultChecked />
        <Switch checked={true} onCheckedChange={() => {}} label="Enabled" />
        <Button>Save changes</Button>
      </Card>
    </UnderverseConfigProvider>
  );
}`;

  const demo = (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Switch the global <code>borderMode</code> below — every Underverse component inside <code>UnderverseConfigProvider</code> adapts proportionally.
        </p>
        <div className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
          {BORDER_MODE_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setActivePreset(preset)}
              className={`px-3 py-1 text-xs font-medium capitalize transition-colors rounded-md ${
                activePreset === preset
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      <UnderverseConfigProvider config={{ borderMode: activePreset }}>
        <div className="grid gap-4 md:grid-cols-2">
          <Card title="Controls & Inputs" description={`Global borderMode="${activePreset}"`}>
            <div className="space-y-3.5">
              <Input placeholder="Text input" />
              <Combobox
                placeholder="Select option"
                options={[
                  { value: "1", label: "Design System" },
                  { value: "2", label: "Engineering" },
                ]}
                onChange={() => {}}
              />
              <DateTimePicker onChange={() => {}} placeholder="Select date & time" />
              <CategoryTreeSelect
                categories={[
                  { id: 1, name: "Technology" },
                  { id: 2, name: "Design", parent_id: 1 },
                ]}
                placeholder="Select category"
              />
              <ColorPicker value="#4f46e5" onChange={() => {}} />
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Checkbox checked={checked} onChange={(e) => setChecked(e.target.checked)} label="Checkbox" />
                <Switch checked={switched} onCheckedChange={setSwitched} label="Switch" />
              </div>
              <Slider value={sliderVal} onChange={setSliderVal} showValue label="Opacity" />
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button onClick={() => setOpen(true)}>Open Modal</Button>
                <DropdownMenu trigger={<Button variant="outline">Menu</Button>}>
                  <DropdownMenuItem label="Action 1" />
                  <DropdownMenuItem label="Action 2" />
                </DropdownMenu>
              </div>
            </div>
          </Card>

          <div className="space-y-4">
            <Alert
              variant="info"
              title="Synchronized Radius"
              description="Alerts, badges, tabs, progress bars, tables, avatars, and pagination all follow the active borderMode."
            />

            <Card title="Feedback, Navigation & Data">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Avatar fallback="UV" size="sm" />
                  <Badge variant="primary">Primary</Badge>
                  <Badge variant="success">Active</Badge>
                  <Badge variant="outline">Outline</Badge>
                </div>

                <Progress value={sliderVal} showValue label="Completion" />

                <RadioGroup value="1" onValueChange={() => {}} variant="card">
                  <RadioGroupItem value="1" label="Card Radio Option" description="Follows panel radius scale" />
                </RadioGroup>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Component</TableHead>
                      <TableHead>Mode</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell>Table & Cells</TableCell>
                      <TableCell>{activePreset}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>

                <Pagination page={page} totalPages={5} onChange={setPage} size="sm" />
              </div>
            </Card>
          </div>
        </div>

        <Modal isOpen={open} onClose={() => setOpen(false)} title={`Modal (${activePreset})`}>
          <p className="text-sm text-muted-foreground">
            This modal surface and its close button inherit <code>borderMode=&quot;{activePreset}&quot;</code> automatically from{" "}
            <code>UnderverseConfigProvider</code>.
          </p>
        </Modal>
      </UnderverseConfigProvider>
    </div>
  );

  const rows: PropsRow[] = [
    {
      property: "children",
      description: "Underverse components that receive the shared configuration.",
      type: "React.ReactNode",
      default: "—",
    },
    {
      property: "config",
      description: "Global borderMode preset (none | sharp | smooth | pill | sm..full) and per-component overrides.",
      type: "UnderverseUIConfig",
      default: "undefined",
    },
  ];
  const order = ["children", "config"];
  const docs = <PropsDocsTable rows={rows} order={order} />;

  return (
    <Tabs
      id="config-provider-tabs"
      tabs={[
        { value: "preview", label: t("tabs.preview"), content: <div className="p-1">{demo}</div> },
        { value: "code", label: t("tabs.code"), content: <CodeBlock code={code} /> },
        { value: "docs", label: t("tabs.document"), content: <div className="p-1">{docs}</div> },
      ]}
      variant="underline"
      size="sm"
    />
  );
}
