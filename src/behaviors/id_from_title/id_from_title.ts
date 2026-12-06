/**
 * Id from title behavior.
 * @module behaviors/id_from_title/id_from_title
 */

// External imports
import slugify from 'slugify';

// Internal imports
import { uniqueId } from '../../helpers/utils/utils';

interface Document {
  id: string;
  type?: string;
  json: {
    title: string;
    [field: string]: any;
  };
}

// Maximum length of an id generated from the title
const maxLength = 255;

/**
 * Generate an id from a title, like the url normalizer of Plone but without
 * dots: quotes are removed, letters transliterated and lower cased, and
 * every other character than a-z, 0-9, underscore and dash is a dash. Long
 * ids are cut at a dash.
 * @method idFromTitle
 * @param {string} title Title.
 * @param {number} length Maximum length of the id.
 * @returns {string} Id, empty if the title has no letters or digits.
 */
export function idFromTitle(title: string, length = maxLength): string {
  const id = slugify(
    (title || '')
      .replace(/['"]/g, '')
      // Symbols are dashes, not words like `and` for `&`
      .replace(/[^\p{L}\p{N}\s_-]/gu, '-'),
    { lower: true },
  )
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '');
  if (id.length <= length) {
    return id;
  }
  const cut = id.slice(0, length);
  return cut.includes('-') ? cut.slice(0, cut.lastIndexOf('-')) : cut;
}

/**
 * Generate an id from a file name, like the url normalizer of Plone: the
 * name is normalized like a title, but an extension of up to 4 letters or
 * digits is kept, so `My Photo.PNG` gives `my-photo.png`.
 * @method idFromFilename
 * @param {string} filename File name.
 * @returns {string} Id, empty if the name has no letters or digits.
 */
export function idFromFilename(filename: string): string {
  const match = /^(.+)\.([\p{L}\p{N}]{1,4})$/u.exec(filename || '');
  const extension = match ? idFromTitle(match[2]) : '';
  if (!match || !/^[a-z0-9]+$/.test(extension)) {
    return idFromTitle(filename);
  }
  const base = idFromTitle(match[1], maxLength - extension.length - 1);
  return base ? `${base}.${extension}` : '';
}

/**
 * Check if the title is the file name of a file or image of the document,
 * like the title Plone frontends give to an uploaded file.
 * @method isFilename
 * @param {Document} document Document.
 * @returns {boolean} True if the title is the name of one of the files.
 */
function isFilename(document: Document): boolean {
  const title = document.json.title;
  return (
    typeof title === 'string' &&
    title !== '' &&
    Object.values(document.json).some(
      (value: any) =>
        value !== null && typeof value === 'object' && value.filename === title,
    )
  );
}

/**
 * Id from title behavior.
 * @constant id_from_title
 */
export const id_from_title = {
  /**
   * Set id
   * @method setId
   * @param {string} id Provided id (can be empty)
   * @param {Array} blacklist Blacklist ids
   */
  setId: function (this: Document, id?: string, blacklist?: string[]): void {
    if (id) {
      this.id = uniqueId(id, blacklist || []);
      return;
    }

    // The file name of an uploaded file keeps its extension, and the counter
    // of a duplicate goes before it, like Plone: `photo-1.png`
    const filenameId = isFilename(this) ? idFromFilename(this.json.title) : '';
    if (filenameId.includes('.')) {
      const dot = filenameId.lastIndexOf('.');
      const base = filenameId.slice(0, dot);
      const extension = filenameId.slice(dot);
      let counter = 0;
      const name = () =>
        counter === 0 ? filenameId : `${base}-${counter}${extension}`;
      while ((blacklist || []).includes(name())) {
        counter += 1;
      }
      this.id = name();
      return;
    }

    // A title without letters or digits gives the type, like Plone
    this.id = uniqueId(
      idFromTitle(this.json.title) || idFromTitle(this.type || '') || 'item',
      blacklist || [],
    );
  },
};
