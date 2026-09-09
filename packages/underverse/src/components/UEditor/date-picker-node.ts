import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { DatePickerNodeView } from "./DatePickerNodeView";

export interface DatePickerNodeOptions {
  HTMLAttributes: Record<string, unknown>;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    datePicker: {
      /** Insert an inline calendar control. */
      setDatePicker: (attributes?: { date?: string }) => ReturnType;
    }
  }
}

export const DatePickerNode = Node.create<DatePickerNodeOptions>({
  name: "datePicker",
  group: "inline",
  inline: true,
  atom: true,

  addOptions() {
    return { HTMLAttributes: {} };
  },

  addAttributes() {
    return {
      date: {
        default: "",
        parseHTML: (element) => element.getAttribute("data-date") || "",
        renderHTML: (attributes) => attributes.date ? { "data-date": attributes.date } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="date-picker"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, { "data-type": "date-picker" }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(DatePickerNodeView);
  },

  addCommands() {
    return {
      setDatePicker:
        (attributes) =>
        ({ commands }) => commands.insertContent({ type: this.name, attrs: attributes }),
    };
  },
});
