/** Recorre entradas del drag & drop (archivos y carpetas) y devuelve todos los archivos. */
export async function readEntry(
  entry: FileSystemEntry,
  relativePath = entry.name
): Promise<File[]> {
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) => {
      ;(entry as FileSystemFileEntry).file(resolve, reject)
    })
    Object.defineProperty(file, 'webkitRelativePath', { value: relativePath, configurable: true })
    return [file]
  }

  if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader()
    const children: FileSystemEntry[] = []
    // readEntries devolve lotes; hay que seguir hasta que esté vacío.
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((resolve) => reader.readEntries(resolve))
      if (!batch.length) break
      children.push(...batch)
    }
    const files: File[] = []
    for (const child of children) {
      files.push(...(await readEntry(child, `${relativePath}/${child.name}`)))
    }
    return files
  }

  return []
}

export async function filesFromDataTransfer(dataTransfer: DataTransfer): Promise<File[]> {
  const entries = Array.from(dataTransfer.items)
    .map((item) => item.webkitGetAsEntry?.())
    .filter((entry): entry is FileSystemEntry => Boolean(entry))

  if (!entries.length) return Array.from(dataTransfer.files)

  const groups = await Promise.all(entries.map((entry) => readEntry(entry)))
  return groups.flat()
}
