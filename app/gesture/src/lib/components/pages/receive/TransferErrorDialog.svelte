<script lang="ts">
  import { fly } from "svelte/transition";
  import type { ReceivedFile } from "@/types/ReceivedFile";
  import * as Dialog from "$lib/components/ui/dialog";
  import { dur, ease, stagger } from "../shared/motion";

  type TransferError =
    | { kind: "session_miss"; message: string }
    | {
        kind: "file_download";
        files: Map<ReceivedFile, { message: string; random_id_to_use_as_render_key: string }>;
      };

  type Props = { open: boolean; from: string; error: TransferError };

  let { open = $bindable(false), from, error }: Props = $props();
</script>

<Dialog.Root bind:open>
  <Dialog.Content class="flex max-h-[85dvh] flex-col gap-6 p-8 sm:max-w-lg motion-reduce:animate-none">
    <Dialog.Header>
      <Dialog.Title>Transfer from {from} failed</Dialog.Title>
      <Dialog.Description>
        {error.kind === "session_miss" ? "The sender's session couldn't be opened." : "These files couldn't be downloaded:"}
      </Dialog.Description>
    </Dialog.Header>
    <div class="min-h-0 flex-1 overflow-y-auto">
      {#if error.kind === "session_miss"}
        <p class="break-all text-sm text-foreground">{error.message}</p>
      {:else}
        <ul class="flex flex-col gap-4">
          {#each Array.from(error.files.entries()) as [file, reason], i (reason.random_id_to_use_as_render_key)}
            <li
              in:fly|global={{ y: 8, duration: dur(250), delay: stagger(i), easing: ease }}
              class="flex flex-col gap-1 border-l-2 border-destructive pl-4"
            >
              <p class="break-all text-sm font-medium text-foreground">{file.fileName}</p>
              <p class="break-all text-sm text-muted-foreground">{reason.message}</p>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  </Dialog.Content>
</Dialog.Root>
