export function sanitizeFileName(name: string) {
  const cleaned = name
    // Replace control characters and OS-forbidden characters with underscore
    .replace(/[\x00-\x1F\x7F<>:"/\\|?*]/g, "_")
    // Replace spaces and other unusual filename characters with underscore
    // Keep letters, numbers, underscore, hyphen, and dot
    .replace(/[^\w.\- ]/g, "_")
    .replace(/[ ]+/g, "_")
    // Avoid Windows reserved names
    .replace(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i, "_$1$2");

  return cleaned || "file";
}
