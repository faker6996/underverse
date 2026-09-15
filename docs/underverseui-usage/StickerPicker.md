# StickerPicker

Source: `packages/underverse/src/components/StickerPicker.tsx`

A standalone, responsive sticker picker component featuring 336 high-fidelity Telegram WebP stickers across 7 popular packs, full-text search, pack tabs, micro-interactions, and zero-bundle CDN image delivery.

## Features

- 🎭 **Telegram WebP Stickers** - 336 stickers organized across 7 popular packs (Pepe, Broken Cats, Spotty Dog, Memes, Hamsters, Waddles, Monkey).
- ⚡ **Zero Local Asset Bloat** - Images are delivered directly from Cloudflare global CDN on demand (`https://tlgrm.eu/_/stickers/...`), keeping package size ultra-light (no image files bundled).
- 🔍 **Real-time Search** - High-speed sticker search filtering across all packs with live matching.
- 📱 **Pack Navigation** - Visual category tabs with pack icons and active states.
- 🌐 **Locale-Aware** - Localized search placeholders and empty state messages.
- 🎨 **Hover Animations** - Dynamic micro-interactions including bounce, wiggle, pulse, and shake animations on hover.
- 🛠️ **Configurable CDN** - Option to customize CDN base URLs or pack endpoints via `setStickerBaseUrl()`.

## Installation

```bash
npm install @underverse-ui/underverse
```

## Usage

### Basic Example

```tsx
import { StickerPicker } from "@underverse-ui/underverse";
import { useState } from "react";

export default function Example() {
  const [selectedSticker, setSelectedSticker] = useState<any>(null);

  return (
    <div>
      <StickerPicker
        onStickerSelect={(sticker) => {
          console.log("Selected:", sticker);
          setSelectedSticker(sticker);
        }}
      />
      {selectedSticker && (
        <div className="mt-4">
          <p>Selected: {selectedSticker.name}</p>
          <img src={selectedSticker.url} alt={selectedSticker.name} className="w-24 h-24" />
        </div>
      )}
    </div>
  );
}
```

### With Custom Props

```tsx
<StickerPicker
  onStickerSelect={(sticker) => console.log(sticker)}
  searchPlaceholder="Search stickers..."
  emptyText="No stickers found"
  emptyHint="Try another search term"
  columns={4}
  maxHeight="24rem"
  className="w-full max-w-md shadow-xl"
/>
```

### Getting Sticker Image URLs

You can also resolve CDN image URLs directly using `getStickerImageUrl`:

```tsx
import { getStickerImageUrl } from "@underverse-ui/underverse";

// Get thumbnail variant (96x96):
const thumbUrl = getStickerImageUrl("pepe", "1", { variant: "thumb" });

// Get display variant (full resolution):
const displayUrl = getStickerImageUrl("pepe", "1", { variant: "display" });
```

### Customizing Sticker CDN

If you proxy stickers through your own CDN or domain:

```tsx
import { setStickerBaseUrl } from "@underverse-ui/underverse";

// Override CDN base URL for all stickers:
setStickerBaseUrl("https://my-cdn.com/stickers");
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `onStickerSelect` | `(sticker: { id: string; name: string; packId: string; url: string }) => void` | **Required** | Callback triggered when a sticker is clicked |
| `className` | `string` | `undefined` | Additional CSS class for container |
| `searchPlaceholder` | `string` | Localized by current locale | Search input placeholder text |
| `emptyText` | `string` | Localized by current locale | Text displayed when no stickers match |
| `emptyHint` | `string` | Localized by current locale | Hint text displayed under empty state |
| `showSearch` | `boolean` | `true` | Show or hide the search bar |
| `showPackNav` | `boolean` | `true` | Show or hide the bottom pack navigation tabs |
| `columns` | `number` | `4` | Number of columns in sticker grid |
| `maxHeight` | `string` | `"20rem"` | Max height of scrollable sticker area |

## Included Sticker Packs

| Pack ID | Name | Count | CDN Endpoint |
|---------|------|-------|--------------|
| `pepe` | Pepe the Frog | 48 | `https://tlgrm.eu/_/stickers/4dd/300/4dd300fd-0a89-3f3d-ac53-8ec93976495e` |
| `broken_cats` | Broken Cats | 48 | `https://tlgrm.eu/_/stickers/697/ba1/697ba160-9c77-3b1a-9d97-86a9ce75ff4d` |
| `spotty` | Spotty Dog | 48 | `https://tlgrm.eu/_/stickers/c2b/583/c2b583cc-71f2-3f42-935b-9a9c7ac16fc5` |
| `memes` | Internet Memes | 48 | `https://tlgrm.eu/_/stickers/8a1/9aa/8a19aab4-98c0-37cb-a3d4-491cb94d7e12` |
| `hamsters` | Cute Hamsters | 48 | `https://tlgrm.eu/_/stickers/7a0/e2e/7a0e2ef1-ff94-4317-a188-4bead80d1756` |
| `waddles` | Waddles Pig | 48 | `https://tlgrm.eu/_/stickers/182/af4/182af458-864d-3756-9525-c4bbe46f7426` |
| `monkey` | Funny Monkey | 48 | `https://tlgrm.eu/_/stickers/610/d58/610d58aa-cd43-46cb-acb2-7c9b3d6e9264` |
