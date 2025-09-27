export function getDropzoneMessage(options: {
  isLoading: boolean;
  loaded: boolean;
  fileName?: string | null;
}): string {
  const { isLoading, loaded, fileName } = options;
  if (isLoading) return "Loading recording…";
  if (loaded) {
    return fileName ? `Recording loaded\n${fileName}` : "Recording loaded";
  }
  return "Drag & drop a recording (.json) here";
}
