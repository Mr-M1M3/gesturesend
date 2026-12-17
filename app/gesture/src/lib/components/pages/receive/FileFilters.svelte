<script lang="ts">
  import ArrowUpDown from "@lucide/svelte/icons/arrow-up-down";
  import ListFilter from "@lucide/svelte/icons/list-filter";
  import * as DropdownMenu from "$lib/components/ui/dropdown-menu";
  import { Button } from "$lib/components/ui/button";
  import type { SortKey } from "./received";

  type Props = {
    devices: { key: string; label: string }[];
    kinds: string[];
    deviceFilter: ReadonlySet<string>;
    kindFilter: ReadonlySet<string>;
    onToggleDevice: (key: string) => void;
    onToggleKind: (kind: string) => void;
    sort: SortKey;
  };

  let { devices, kinds, deviceFilter, kindFilter, onToggleDevice, onToggleKind, sort = $bindable() }: Props = $props();

  const active = $derived(deviceFilter.size + kindFilter.size);
  const sorts: { value: SortKey; label: string }[] = [
    { value: "newest", label: "Date, newest first" },
    { value: "oldest", label: "Date, oldest first" },
    { value: "name-asc", label: "Name A→Z" },
    { value: "name-desc", label: "Name Z→A" },
  ];
</script>

<div class="flex shrink-0 items-center justify-end gap-2">
  <DropdownMenu.Root>
    <DropdownMenu.Trigger>
      {#snippet child({ props })}
        <Button {...props} variant="outline" size="sm" class="rounded-full">
          <ListFilter data-icon="inline-start" />
          Filter{active ? ` (${active})` : ""}
        </Button>
      {/snippet}
    </DropdownMenu.Trigger>
    <DropdownMenu.Content align="end" class="max-h-[60dvh] w-56 overflow-y-auto">
      <DropdownMenu.Label>Devices</DropdownMenu.Label>
      {#each devices as d (d.key)}
        <DropdownMenu.CheckboxItem checked={deviceFilter.has(d.key)} onCheckedChange={() => onToggleDevice(d.key)} closeOnSelect={false}>
          {d.label}
        </DropdownMenu.CheckboxItem>
      {/each}
      <DropdownMenu.Separator />
      <DropdownMenu.Label>File types</DropdownMenu.Label>
      {#each kinds as kind (kind)}
        <DropdownMenu.CheckboxItem checked={kindFilter.has(kind)} onCheckedChange={() => onToggleKind(kind)} closeOnSelect={false} class="capitalize">
          {kind}
        </DropdownMenu.CheckboxItem>
      {/each}
    </DropdownMenu.Content>
  </DropdownMenu.Root>

  <DropdownMenu.Root>
    <DropdownMenu.Trigger>
      {#snippet child({ props })}
        <Button {...props} variant="outline" size="sm" class="rounded-full">
          <ArrowUpDown data-icon="inline-start" />
          Sort
        </Button>
      {/snippet}
    </DropdownMenu.Trigger>
    <DropdownMenu.Content align="end" class="w-52">
      <DropdownMenu.RadioGroup value={sort} onValueChange={(v) => (sort = v as SortKey)}>
        {#each sorts as s (s.value)}
          <DropdownMenu.RadioItem value={s.value}>{s.label}</DropdownMenu.RadioItem>
        {/each}
      </DropdownMenu.RadioGroup>
    </DropdownMenu.Content>
  </DropdownMenu.Root>
</div>