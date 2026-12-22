import { Directory, File, Paths } from 'expo-file-system';

function packageDirectory(id: string) {
  return new Directory(Paths.document, 'leogid-walks-v1', id);
}

export async function prepareOfflineShell() {}

export async function putOfflineFile(id: string, name: string, response: Response, size: number, _mime: string) {
  const contents = new Uint8Array(await response.arrayBuffer());
  if (contents.byteLength !== size) throw new Error('Файл изменился во время загрузки.');
  const directory = packageDirectory(id);
  directory.create({ idempotent: true, intermediates: true });
  const file = new File(directory, name);
  file.create();
  file.write(contents);
  if (file.size !== size) throw new Error('Не удалось сохранить файл.');
}

export async function getOfflineFile(id: string, name: string): Promise<string | null> {
  const file = new File(packageDirectory(id), name);
  return file.exists ? file.uri : null;
}

export function releaseOfflineFile(_uri: string) {}

export async function deleteOfflineFiles(id: string) {
  const directory = packageDirectory(id);
  if (directory.exists) directory.delete();
}

export function offlineAppLaunch() {
  return false;
}
