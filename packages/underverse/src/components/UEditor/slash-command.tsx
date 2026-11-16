"use client";

import { Extension } from "@tiptap/core";
import type { Editor, Range } from "@tiptap/core";
import { Suggestion } from "@tiptap/suggestion";
import type { SuggestionProps } from "@tiptap/suggestion";
import { ReactRenderer } from "@tiptap/react";
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import {
  FileCode,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Quote,
  Table,
  Type,
  Info,
  Bookmark as BookmarkIcon,
  Paperclip,
  CheckSquare,
  CircleCheckBig,
  CircleDot,
  CalendarDays,
  Image as ImageIcon,
} from "lucide-react";
import { cn } from "../../utils/cn";
import { destroyTippyInstance, getFirstTippyInstance, hideTippyInstance, setTippyReferenceClientRect, tippy, type TippyInstanceResult } from "./tippy-interop";
import { resolveUEditorPortalContainer, type UEditorPortalContainerGetter } from "../overlay-portal-context";

export type SlashCommandMessages = {
  noResults: string;
  basicBlocks: string;
  style: string;
  insert: string;
  upload: string;
  forms: string;
  text: string;
  textDesc: string;
  heading1: string;
  heading1Desc: string;
  heading2: string;
  heading2Desc: string;
  heading3: string;
  heading3Desc: string;
  bulletList: string;
  bulletListDesc: string;
  orderedList: string;
  orderedListDesc: string;
  todoList: string;
  todoListDesc: string;
  quote: string;
  quoteDesc: string;
  codeBlock: string;
  codeBlockDesc: string;
  divider: string;
  dividerDesc: string;
  date: string;
  dateDesc: string;
  table: string;
  tableDesc: string;
  callout: string;
  calloutDesc: string;
  bookmark: string;
  bookmarkDesc: string;
  image: string;
  imageDesc: string;
  fileCard: string;
  fileCardDesc: string;
  formCheckbox: string;
  formCheckboxDesc: string;
  roundCheckbox: string;
  roundCheckboxDesc: string;
  formRadio: string;
  formRadioDesc: string;
};

const DEFAULT_MESSAGES: SlashCommandMessages = {
  noResults: "No results",
  basicBlocks: "Basic Blocks",
  style: "Style",
  insert: "Insert",
  upload: "Upload",
  forms: "Forms",
  text: "Text",
  textDesc: "Start writing with plain text",
  heading1: "Heading 1",
  heading1Desc: "Large section heading",
  heading2: "Heading 2",
  heading2Desc: "Medium section heading",
  heading3: "Heading 3",
  heading3Desc: "Small section heading",
  bulletList: "Bullet List",
  bulletListDesc: "Create a simple bullet list",
  orderedList: "Numbered List",
  orderedListDesc: "Create a list with numbering",
  todoList: "Todo List",
  todoListDesc: "Track tasks with a todo list",
  quote: "Quote",
  quoteDesc: "Capture a quote",
  codeBlock: "Code Block",
  codeBlockDesc: "Display code with syntax highlighting",
  divider: "Divider",
  dividerDesc: "Visually divide blocks",
  date: "Date",
  dateDesc: "Insert a date from the calendar",
  table: "Table",
  tableDesc: "Insert a table",
  callout: "Callout",
  calloutDesc: "Highlight key info with a callout block",
  bookmark: "Bookmark Card",
  bookmarkDesc: "Embed a link as a bookmark card",
  image: "Image",
  imageDesc: "Upload or embed an image",
  fileCard: "File Attachment",
  fileCardDesc: "Upload a file card attachment",
  formCheckbox: "Form Checkbox",
  formCheckboxDesc: "Insert an interactive checkbox field",
  roundCheckbox: "Round Checkbox",
  roundCheckboxDesc: "Insert a circular interactive checkbox",
  formRadio: "Form Radio Button",
  formRadioDesc: "Insert an interactive radio button field",
};

export type SlashCommandExecutionContext = {
  editor: Editor;
  range?: Range | null;
};

export type SlashCommandItem = {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  category?: "style" | "insert" | "upload" | "forms" | string;
  badge?: string;
  searchTerms?: string[];
  command: (ctx: SlashCommandExecutionContext) => void;
};

/** Public props for the `SlashCommandList` component. */
type SlashCommandListProps = {
  items: SlashCommandItem[];
  command: (item: SlashCommandItem) => void;
  messages: SlashCommandMessages;
};

export type SlashCommandListRef = {
  onKeyDown: (props: { event: KeyboardEvent }) => boolean;
};

function useResettingIndex(resetToken: unknown) {
  const [state, setState] = React.useState<{ resetToken: unknown; index: number }>({ resetToken, index: 0 });
  const selectedIndex = Object.is(state.resetToken, resetToken) ? state.index : 0;

  const setSelectedIndex = React.useCallback((nextIndex: React.SetStateAction<number>) => {
    setState((prev) => {
      const prevIndex = Object.is(prev.resetToken, resetToken) ? prev.index : 0;
      return {
        resetToken,
        index: typeof nextIndex === "function" ? (nextIndex as (value: number) => number)(prevIndex) : nextIndex,
      };
    });
  }, [resetToken]);

  return [selectedIndex, setSelectedIndex] as const;
}

function getCommandChain(editor: Editor, range?: Range | null) {
  const chain = editor.chain().focus();
  return range ? chain.deleteRange(range) : chain;
}

export function buildSlashCommandMessages(translate: (key: string) => string): SlashCommandMessages {
  return {
    noResults: translate("slashCommand.noResults"),
    basicBlocks: translate("slashCommand.basicBlocks"),
    style: translate("slashCommand.style") || "Style",
    insert: translate("slashCommand.insert") || "Insert",
    upload: translate("slashCommand.upload") || "Upload",
    forms: translate("slashCommand.forms") || "Forms",
    image: translate("slashCommand.image") || "Image",
    imageDesc: translate("slashCommand.imageDesc") || "Upload or embed an image",
    text: translate("slashCommand.text"),
    textDesc: translate("slashCommand.textDesc"),
    heading1: translate("slashCommand.heading1"),
    heading1Desc: translate("slashCommand.heading1Desc"),
    heading2: translate("slashCommand.heading2"),
    heading2Desc: translate("slashCommand.heading2Desc"),
    heading3: translate("slashCommand.heading3"),
    heading3Desc: translate("slashCommand.heading3Desc"),
    bulletList: translate("slashCommand.bulletList"),
    bulletListDesc: translate("slashCommand.bulletListDesc"),
    orderedList: translate("slashCommand.orderedList"),
    orderedListDesc: translate("slashCommand.orderedListDesc"),
    todoList: translate("slashCommand.todoList"),
    todoListDesc: translate("slashCommand.todoListDesc"),
    quote: translate("slashCommand.quote"),
    quoteDesc: translate("slashCommand.quoteDesc"),
    codeBlock: translate("slashCommand.codeBlock"),
    codeBlockDesc: translate("slashCommand.codeBlockDesc"),
    divider: translate("slashCommand.divider") || "Divider",
    dividerDesc: translate("slashCommand.dividerDesc") || "Visually divide blocks",
    date: translate("slashCommand.date") || "Date",
    dateDesc: translate("slashCommand.dateDesc") || "Insert a date from the calendar",
    table: translate("slashCommand.table") || "Table",
    tableDesc: translate("slashCommand.tableDesc") || "Insert a table",
    callout: translate("slashCommand.callout") || "Callout",
    calloutDesc: translate("slashCommand.calloutDesc") || "Highlight key info with a callout block",
    bookmark: translate("slashCommand.bookmark") || "Bookmark Card",
    bookmarkDesc: translate("slashCommand.bookmarkDesc") || "Embed a link as a bookmark card",
    fileCard: translate("slashCommand.fileCard") || "File Attachment",
    fileCardDesc: translate("slashCommand.fileCardDesc") || "Upload a file card attachment",
    formCheckbox: translate("slashCommand.formCheckbox") || "Form Checkbox",
    formCheckboxDesc: translate("slashCommand.formCheckboxDesc") || "Insert an interactive checkbox field",
    roundCheckbox: translate("slashCommand.roundCheckbox") || "Round Checkbox",
    roundCheckboxDesc: translate("slashCommand.roundCheckboxDesc") || "Insert a circular interactive checkbox",
    formRadio: translate("slashCommand.formRadio") || "Form Radio Button",
    formRadioDesc: translate("slashCommand.formRadioDesc") || "Insert an interactive radio button field",
  };
}

export function buildSlashCommandItems({
  query,
  messages,
}: {
  query: string;
  messages: SlashCommandMessages;
}): SlashCommandItem[] {
  const run = (handler: (ctx: SlashCommandExecutionContext) => void) => handler;

  return [
    // --- Style ---
    {
      icon: Type,
      title: messages.text,
      description: messages.textDesc,
      category: "style",
      searchTerms: ["p", "paragraph", "text", "van ban", "vanban"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).setParagraph().run();
      }),
    },
    {
      icon: Heading1,
      title: messages.heading1,
      description: messages.heading1Desc,
      category: "style",
      searchTerms: ["h1", "heading1", "tieu de 1", "tieude1"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).setNode("heading", { level: 1 }).run();
      }),
    },
    {
      icon: Heading2,
      title: messages.heading2,
      description: messages.heading2Desc,
      category: "style",
      searchTerms: ["h2", "heading2", "tieu de 2", "tieude2"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).setNode("heading", { level: 2 }).run();
      }),
    },
    {
      icon: Heading3,
      title: messages.heading3,
      description: messages.heading3Desc,
      category: "style",
      searchTerms: ["h3", "heading3", "tieu de 3", "tieude3"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).setNode("heading", { level: 3 }).run();
      }),
    },
    {
      icon: List,
      title: messages.bulletList,
      description: messages.bulletListDesc,
      category: "style",
      searchTerms: ["ul", "bullet", "danh sach", "danhsach"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).toggleBulletList().run();
      }),
    },
    {
      icon: ListOrdered,
      title: messages.orderedList,
      description: messages.orderedListDesc,
      category: "style",
      searchTerms: ["ol", "number", "so", "thutu"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).toggleOrderedList().run();
      }),
    },
    {
      icon: ListTodo,
      title: messages.todoList,
      description: messages.todoListDesc,
      category: "style",
      searchTerms: ["todo", "task", "cong viec", "congviec", "checkbox"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).toggleTaskList().run();
      }),
    },
    {
      icon: Quote,
      title: messages.quote,
      description: messages.quoteDesc,
      category: "style",
      searchTerms: ["blockquote", "quote", "trich dan", "trichdan"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).toggleBlockquote().run();
      }),
    },
    {
      icon: FileCode,
      title: messages.codeBlock,
      description: messages.codeBlockDesc,
      category: "style",
      searchTerms: ["code", "pre", "ma", "laptrinh"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).toggleCodeBlock().run();
      }),
    },

    // --- Insert ---
    {
      icon: Table,
      title: messages.table,
      description: messages.tableDesc,
      category: "insert",
      searchTerms: ["table", "grid", "bang"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
      }),
    },
    {
      icon: Info,
      title: messages.callout || "Callout",
      description: messages.calloutDesc || "Highlight key info with a callout block",
      category: "insert",
      searchTerms: ["callout", "alert", "note", "chu thich", "chuthich"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).setCallout().run();
      }),
    },
    {
      icon: Minus,
      title: messages.divider,
      description: messages.dividerDesc,
      category: "insert",
      searchTerms: ["divider", "hr", "line", "phan cach", "phancach"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).setHorizontalRule().run();
      }),
    },
    {
      icon: CalendarDays,
      title: messages.date,
      description: messages.dateDesc,
      category: "insert",
      searchTerms: ["calendar", "date", "ngay", "lich"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).setDatePicker().run();
      }),
    },
    {
      icon: BookmarkIcon,
      title: messages.bookmark || "Bookmark Card",
      description: messages.bookmarkDesc || "Embed a link as a bookmark card",
      category: "insert",
      searchTerms: ["bookmark", "link", "the lien ket", "lienket"],
      command: run(({ editor, range }) => {
        const url = window.prompt("Enter URL for bookmark:");
        if (url) {
          getCommandChain(editor, range).setBookmark({ url }).run();
        }
      }),
    },

    // --- Upload ---
    {
      icon: ImageIcon,
      title: messages.image || "Image",
      description: messages.imageDesc || "Upload or embed an image",
      category: "upload",
      searchTerms: ["image", "photo", "picture", "anh", "hinh anh"],
      command: run(({ editor, range }) => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = "image/*";
        input.onchange = () => {
          const file = input.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = reader.result as string;
            getCommandChain(editor, range).setImage({ src: dataUrl }).run();
          };
          reader.readAsDataURL(file);
        };
        input.click();
      }),
    },
    {
      icon: Paperclip,
      title: messages.fileCard || "File Attachment",
      description: messages.fileCardDesc || "Upload a file card attachment",
      category: "upload",
      searchTerms: ["file", "attachment", "tep", "dinh kem"],
      command: run(({ editor, range }) => {
        const input = document.createElement("input");
        input.type = "file";
        input.onchange = () => {
          const file = input.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = reader.result as string;
            getCommandChain(editor, range).setFileCard({
              src: dataUrl,
              fileName: file.name,
              fileSize: file.size,
              fileType: file.type,
            }).run();
          };
          reader.readAsDataURL(file);
        };
        input.click();
      }),
    },

    // --- Forms ---
    {
      icon: CheckSquare,
      title: messages.formCheckbox,
      description: messages.formCheckboxDesc,
      category: "forms",
      searchTerms: ["checkbox", "square checkbox", "bieu mau", "o vuong"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).setFormCheckbox().run();
      }),
    },
    {
      icon: CircleCheckBig,
      title: messages.roundCheckbox,
      description: messages.roundCheckboxDesc,
      category: "forms",
      searchTerms: ["roundcheckbox", "round checkbox", "circle checkbox", "checkbox tron"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).setFormCheckbox({ variant: "circle" }).run();
      }),
    },
    {
      icon: CircleDot,
      title: messages.formRadio,
      description: messages.formRadioDesc,
      category: "forms",
      searchTerms: ["radio", "form radio", "nut tron"],
      command: run(({ editor, range }) => {
        getCommandChain(editor, range).setFormRadio().run();
      }),
    },
  ].filter((item) => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return true;

    return [item.title, item.description, ...(item.searchTerms ?? [])]
      .some((value) => value.toLowerCase().includes(normalizedQuery));
  });
}

export const SlashCommandList = forwardRef<SlashCommandListRef, SlashCommandListProps>((props, ref) => {
  const [selectedIndex, setSelectedIndex] = useResettingIndex(props.items);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = React.useId();

  useEffect(() => {
    const selectedElement = listRef.current?.querySelector<HTMLElement>(`[data-index="${selectedIndex}"]`);
    selectedElement?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex, props.items]);

  useImperativeHandle(ref, () => ({
    onKeyDown: (keyProps: { event: KeyboardEvent }) => {
      if (!keyProps || !keyProps.event) return false;
      const { event } = keyProps;
      if (props.items.length === 0) {
        return false;
      }

      if (event.key === "ArrowUp") {
        setSelectedIndex((prev) => (prev + props.items.length - 1) % props.items.length);
        return true;
      }
      if (event.key === "ArrowDown") {
        setSelectedIndex((prev) => (prev + 1) % props.items.length);
        return true;
      }
      if (event.key === "Enter") {
        const item = props.items[selectedIndex];
        if (item) {
          props.command(item);
        }
        return true;
      }
      return false;
    },
  }));

  if (props.items.length === 0) {
    return (
      <div
        role="status"
        className="w-[268px] p-3 text-center text-xs font-medium text-muted-foreground bg-popover/95 backdrop-blur-md border border-border/60 rounded-2xl shadow-xl select-none"
      >
        {props.messages.noResults}
      </div>
    );
  }

  return (
    <div
      ref={listRef}
      id={listId}
      role="listbox"
      aria-label={props.messages.basicBlocks}
      aria-activedescendant={`${listId}-option-${selectedIndex}`}
      className="w-[268px] max-h-80 overflow-y-auto bg-popover/95 backdrop-blur-md text-popover-foreground border border-border/60 rounded-2xl p-1.5 shadow-2xl select-none focus:outline-none scrollbar-thin [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-muted-foreground/20 hover:[&::-webkit-scrollbar-thumb]:bg-muted-foreground/40"
    >
      {props.items.map((item, index) => {
        const resolveCategoryKey = (cat?: string) => {
          if (cat === "insert") return "insert";
          if (cat === "upload") return "upload";
          if (cat === "forms") return "forms";
          return "style";
        };

        const currentCatKey = resolveCategoryKey(item.category);
        const prevCatKey = index > 0 ? resolveCategoryKey(props.items[index - 1]?.category) : null;
        const isFirstInCategory = prevCatKey !== currentCatKey;

        const categoryLabel =
          currentCatKey === "insert"
            ? props.messages.insert || "Insert"
            : currentCatKey === "upload"
              ? props.messages.upload || "Upload"
              : currentCatKey === "forms"
                ? props.messages.forms || "Forms"
                : props.messages.style || "Style";

        return (
          <React.Fragment key={`${item.title}-${index}`}>
            {isFirstInCategory && (
              <>
                {index > 0 && <div className="my-1.5 mx-1 border-t border-border/40" />}
                <div className="px-2.5 pt-2 pb-1 select-none">
                  <span className="text-xs font-semibold text-muted-foreground/80">
                    {categoryLabel}
                  </span>
                </div>
              </>
            )}
            <button
              type="button"
              id={`${listId}-option-${index}`}
              role="option"
              aria-selected={selectedIndex === index}
              tabIndex={-1}
              data-index={index}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => props.command(item)}
              onMouseEnter={() => setSelectedIndex(index)}
              className={cn(
                "group flex items-center w-full gap-2.5 px-2.5 py-1.5 rounded-xl text-left text-sm transition-colors cursor-pointer select-none",
                selectedIndex === index
                  ? "bg-accent text-accent-foreground font-medium"
                  : "text-foreground/85 hover:bg-accent/50 hover:text-foreground",
              )}
            >
              <item.icon
                aria-hidden="true"
                className={cn(
                  "w-4 h-4 shrink-0 transition-colors",
                  selectedIndex === index
                    ? "text-accent-foreground"
                    : "text-muted-foreground group-hover:text-foreground",
                )}
              />
              <span className="truncate leading-none text-[13.5px]">
                {item.title}
              </span>
              {item.badge && (
                <span
                  className={cn(
                    "ml-auto text-[10.5px] font-mono tracking-tight transition-colors shrink-0",
                    selectedIndex === index
                      ? "text-accent-foreground/70"
                      : "text-muted-foreground/60 group-hover:text-muted-foreground",
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          </React.Fragment>
        );
      })}
    </div>
  );
});

SlashCommandList.displayName = "SlashCommandList";

export const SlashCommand = Extension.create<{
  messages: SlashCommandMessages;
  getPortalContainer?: UEditorPortalContainerGetter;
}>({
  name: "slashCommand",

  addOptions() {
    return {
      messages: DEFAULT_MESSAGES,
      getPortalContainer: undefined,
    };
  },

  addProseMirrorPlugins() {
    const messages = this.options.messages;

    return [
      Suggestion({
        editor: this.editor,
        char: "/",
        command: ({ editor, range, props }: { editor: Editor; range: Range; props: SlashCommandItem }) => {
          props.command({ editor, range });
        },
        items: ({ query }) => buildSlashCommandItems({ query, messages }),
        render: () => {
          let component: ReactRenderer<SlashCommandListRef, SlashCommandListProps> | undefined;
          let popup: TippyInstanceResult | undefined;

          return {
            onStart: (props: SuggestionProps<SlashCommandItem>) => {
              component = new ReactRenderer(SlashCommandList, {
                props: {
                  ...props,
                  messages,
                },
                editor: props.editor,
              });

              if (!props.clientRect) {
                return;
              }

              const portalContainer = resolveUEditorPortalContainer(this.options.getPortalContainer);
              if (!portalContainer) return;
              popup = tippy(portalContainer, {
                getReferenceClientRect: props.clientRect as () => DOMRect,
                appendTo: () => portalContainer,
                content: component.element,
                showOnCreate: true,
                interactive: true,
                trigger: "manual",
                placement: "bottom-start",
                zIndex: 99999,
              });
            },
            onUpdate(props: SuggestionProps<SlashCommandItem>) {
              component?.updateProps({
                ...props,
                messages,
              });

              if (!props.clientRect) {
                return;
              }

              setTippyReferenceClientRect(getFirstTippyInstance(popup), props.clientRect as () => DOMRect);
            },
            onKeyDown(props: { event: KeyboardEvent }) {
              if (!props || !props.event) return false;
              const popupInstance = getFirstTippyInstance(popup);
              if (props.event.key === "Escape") {
                hideTippyInstance(popupInstance);
                return true;
              }

              return component?.ref?.onKeyDown(props) ?? false;
            },
            onExit() {
              destroyTippyInstance(getFirstTippyInstance(popup));
              component?.destroy();
            },
          };
        },
      }),
    ];
  },
});
