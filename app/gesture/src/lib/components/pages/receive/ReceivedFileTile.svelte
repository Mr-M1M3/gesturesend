<script lang="ts">
  import { convertFileSrc } from "@tauri-apps/api/core";
  import { filetype_to_media_kind } from "$lib/media-kind";
  import { openInFileExplorer } from "$lib/file-explorer";
  import FileCard from "../shared/FileCard.svelte";
  import type { Receipt, ReceiptFormat } from "./received";

  let { receipt, format }: { receipt: Receipt; format: ReceiptFormat } =
    $props();

  const file = $derived(receipt.file);
</script>

<button
  type="button"
  onclick={() => openInFileExplorer(file)}
  title="Show {file.fileName} in file explorer"
  class="w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
>
  <FileCard
    system_path={file.saved_at}
    name={file.fileName}
    kind={filetype_to_media_kind(file.fileType)}
    label={format.ext(file.fileName)}
  >
    <p class="truncate text-xs text-muted-foreground" title={file.fileType}>
      {format.bytes(file.size)}, {format.savedAt(
        new Date(receipt.receivedAt).toISOString(),
      )}
    </p>
    {#if file.sha256}
      <code class="truncate text-xs text-muted-foreground" title={file.sha256}>
        {format.short(file.sha256)}
      </code>
    {/if}
  </FileCard>
</button>
