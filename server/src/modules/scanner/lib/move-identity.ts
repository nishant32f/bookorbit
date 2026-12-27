import { stat } from 'fs/promises';
import { pathsReferToSameEntry } from '../../../common/utils/path-identity.utils';
import type { BookFile } from '../../../db/schema';
import type { FileStat } from './walk';
import type { FileHasher } from './file-hasher';
import { computeFileHash } from './hash';

type PreviousFile = Pick<BookFile, 'absolutePath' | 'sizeBytes' | 'mtime' | 'fileHash'>;
type CurrentFile = Pick<FileStat, 'absolutePath' | 'sizeBytes' | 'mtime'>;

/**
 * Whether the file at a new path is the recorded one, moved. An inode match is only a candidate: the
 * old path must be gone, and size, modification time and content must all agree.
 */
export async function isSameMovedFile(current: CurrentFile, previous: PreviousFile, hashFile: FileHasher = computeFileHash): Promise<boolean> {
  if (
    current.absolutePath === previous.absolutePath ||
    current.sizeBytes !== previous.sizeBytes ||
    current.mtime.getTime() !== previous.mtime?.getTime() ||
    !previous.fileHash
  ) {
    return false;
  }

  try {
    const previousStat = await stat(previous.absolutePath);
    if (previousStat.isFile() && !(await pathsReferToSameEntry(previous.absolutePath, current.absolutePath))) return false;
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || (error.code !== 'ENOENT' && error.code !== 'ENOTDIR')) return false;
  }

  try {
    return (await hashFile(current.absolutePath)) === previous.fileHash;
  } catch {
    return false;
  }
}
