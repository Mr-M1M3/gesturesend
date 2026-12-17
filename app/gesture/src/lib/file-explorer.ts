/** Placeholder: replace with a real "reveal in file explorer" implementation. */
export function openInFileExplorer(file: { fileName: string; saved_at?: string }): void {
  alert(file.saved_at ?? file.fileName);
}