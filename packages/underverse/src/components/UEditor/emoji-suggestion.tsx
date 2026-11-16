"use client";

import { Extension } from "@tiptap/core";
import { Suggestion } from "@tiptap/suggestion";
import { ReactRenderer } from "@tiptap/react";
import { PluginKey } from "@tiptap/pm/state";
import React, { forwardRef, useImperativeHandle } from "react";
import type { Editor, Range } from "@tiptap/core";
import type { SuggestionProps } from "@tiptap/suggestion";
import { Smile } from "lucide-react";
import { useSmartTranslations } from "../../hooks/useSmartTranslations";
import { EmojiGridButton, formatEmojiCountLabel } from "../emoji-ui";
import { destroyTippyInstance, getFirstTippyInstance, hideTippyInstance, setTippyReferenceClientRect, tippy, type TippyInstanceResult } from "./tippy-interop";
import { resolveUEditorPortalContainer, type UEditorPortalContainerGetter } from "../overlay-portal-context";

type EmojiItem = {
    emoji: string;
    name: string;
};

/** Public props for the `EmojiList` component. */
type EmojiListProps = {
    items: EmojiItem[];
    command: (item: EmojiItem) => void;
};

type EmojiListRef = {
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

const EmojiList = forwardRef<EmojiListRef, EmojiListProps>((props, ref) => {
    const t = useSmartTranslations("UEditor");
    const [selectedIndex, setSelectedIndex] = useResettingIndex(props.items);
    const listId = React.useId();
    const showingCountLabel = formatEmojiCountLabel(t("emojiSuggestion.showingCount"), 64, props.items.length);

    useImperativeHandle(ref, () => ({
        onKeyDown: (keyProps: { event: KeyboardEvent }) => {
            if (!keyProps || !keyProps.event) return false;
            const { event } = keyProps;
            if (event.key === "ArrowUp") {
                setSelectedIndex((prev) => (prev + props.items.length - 1) % props.items.length);
                return true;
            }
            if (event.key === "ArrowDown") {
                setSelectedIndex((prev) => (prev + 1) % props.items.length);
                return true;
            }
            if (event.key === "ArrowLeft") {
                setSelectedIndex((prev) => Math.max(0, prev - 8));
                return true;
            }
            if (event.key === "ArrowRight") {
                setSelectedIndex((prev) => Math.min(props.items.length - 1, prev + 8));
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
            <div role="status" className="w-80 p-4 text-center text-sm text-muted-foreground bg-card border border-border/50 rounded-2xl shadow-lg">
                {t("emojiSuggestion.noResults")}
            </div>
        );
    }

    return (
        <div
            id={listId}
            role="listbox"
            aria-label={t("emojiSuggestion.title")}
            aria-activedescendant={`${listId}-option-${selectedIndex}`}
            className="w-80 max-h-80 overflow-y-auto bg-card border border-border/50 rounded-2xl shadow-lg"
        >
            <div className="px-3 py-2 border-b bg-muted/30">
                <div className="flex items-center gap-2">
                    <Smile className="w-4 h-4 text-primary" />
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("emojiSuggestion.title")}</span>
                </div>
            </div>
            <div className="p-3">
                <div className="grid grid-cols-8 gap-1">
                    {props.items.slice(0, 64).map((item, index) => (
                        <EmojiGridButton
                            key={item.name}
                            id={`${listId}-option-${index}`}
                            role="option"
                            aria-selected={selectedIndex === index}
                            tabIndex={-1}
                            emoji={item.emoji}
                            name={item.name}
                            onClick={() => props.command(item)}
                            active={selectedIndex === index}
                            className="text-xl"
                        />
                    ))}
                </div>
                {props.items.length > 64 && (
                    <div className="mt-2 text-xs text-center text-muted-foreground">
                        {showingCountLabel}
                    </div>
                )}
            </div>
        </div>
    );
});

EmojiList.displayName = "EmojiList";

let allEmojiItemsPromise: Promise<EmojiItem[]> | null = null;

function loadAllEmojiItems() {
    allEmojiItemsPromise ??= import("./emojis").then(({ EMOJI_LIST }) => (
        EMOJI_LIST.flatMap((category) => category.emojis)
    ));
    return allEmojiItemsPromise;
}

const getEmojiSuggestionItems = async ({ query }: { query: string }): Promise<EmojiItem[]> => {
    const allEmojis = await loadAllEmojiItems();

    if (!query.trim()) {
        // Return popular emojis when no query
        return allEmojis.slice(0, 64);
    }

    const searchQuery = query.toLowerCase();
    return allEmojis.filter(
        (emoji) =>
            emoji.name.toLowerCase().includes(searchQuery) ||
            emoji.emoji.includes(query)
    );
};

export const EmojiSuggestion = Extension.create<{ getPortalContainer?: UEditorPortalContainerGetter }>({
    name: "emojiSuggestion",

    addOptions() {
        return { getPortalContainer: undefined };
    },

    addProseMirrorPlugins() {
        return [
            Suggestion({
                editor: this.editor,
                char: ":",
                pluginKey: new PluginKey("emojiSuggestion"),
                command: ({ editor, range, props }: { editor: Editor; range: Range; props: EmojiItem }) => {
                    editor.chain().focus().deleteRange(range).insertContent(props.emoji).run();
                },
                items: getEmojiSuggestionItems,
                render: () => {
                    let component: ReactRenderer<EmojiListRef, EmojiListProps> | undefined;
                    let popup: TippyInstanceResult | undefined;

                    return {
                        onStart: (props: SuggestionProps<EmojiItem>) => {
                            component = new ReactRenderer(EmojiList, {
                                props,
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
                        onUpdate(props: SuggestionProps<EmojiItem>) {
                            component?.updateProps(props);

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
