/**
 * ID from title behavior tests.
 * @module behaviors/id_from_title/id_from_title.test
 */

// External imports
import { describe, it, expect } from 'vitest';

// Internal imports
import { idFromFilename, idFromTitle, id_from_title } from './id_from_title';

describe('id_from_title', () => {
  describe('setId', () => {
    it('uses provided id when not in blacklist', () => {
      const doc = { id: '', json: { title: 'My Title' } };
      id_from_title.setId.call(doc, 'my-id', ['other']);
      expect(doc.id).toBe('my-id');
    });

    it('appends counter when id is in blacklist', () => {
      const doc = { id: '', json: { title: 'My Title' } };
      id_from_title.setId.call(doc, 'my-id', ['my-id']);
      expect(doc.id).toBe('my-id-1');
    });

    it('slugifies title when id is not provided', () => {
      const doc = { id: '', json: { title: 'My Title! @Test' } };
      id_from_title.setId.call(doc);
      expect(doc.id).toBe('my-title-test');
    });

    it('gives the type for a title without letters or digits', () => {
      const doc = { id: '', type: 'Page', json: { title: '?!, & %' } };
      id_from_title.setId.call(doc);
      expect(doc.id).toBe('page');
    });

    it('keeps the extension when the title is the name of a file', () => {
      const image = { filename: 'My Photo.PNG', 'content-type': 'image/png' };
      const doc = { id: '', json: { title: 'My Photo.PNG', image } };
      id_from_title.setId.call(doc);
      expect(doc.id).toBe('my-photo.png');
    });

    it('puts the counter of a duplicate file name before the extension', () => {
      const file = { filename: 'report.pdf' };
      const doc = { id: '', json: { title: 'report.pdf', file } };
      id_from_title.setId.call(doc, undefined, ['report.pdf', 'report-1.pdf']);
      expect(doc.id).toBe('report-2.pdf');
    });

    it('drops the dots of a title which is not the name of a file', () => {
      const file = { filename: 'other.pdf' };
      const doc = { id: '', json: { title: 'Release 1.0', file } };
      id_from_title.setId.call(doc);
      expect(doc.id).toBe('release-1-0');
    });

    it('cuts long ids at a dash', () => {
      const doc = { id: '', json: { title: 'Lorem ipsum '.repeat(100) } };
      id_from_title.setId.call(doc);
      expect(doc.id.length).toBeLessThanOrEqual(255);
      expect(doc.id.startsWith('lorem-ipsum-lorem')).toBe(true);
      expect(doc.id.endsWith('-')).toBe(false);
    });
  });

  describe('idFromTitle', () => {
    it('makes every character but letters, digits, underscore and dash a dash', () => {
      expect(
        idFromTitle('The Plone universe: the ecosystem, and how it evolved'),
      ).toBe('the-plone-universe-the-ecosystem-and-how-it-evolved');
      expect(idFromTitle('Q&A: 100% ready; #1 = best')).toBe(
        'q-a-100-ready-1-best',
      );
      expect(idFromTitle('Version 2.0 of my_module')).toBe(
        'version-2-0-of-my_module',
      );
    });

    it('removes quotes and transliterates letters', () => {
      expect(idFromTitle('Rob\'s "best" Café')).toBe('robs-best-cafe');
      expect(idFromTitle('Straße Ærø')).toBe('strasse-aero');
    });

    it('trims dashes and underscores', () => {
      expect(idFromTitle('  -- Hello. --  ')).toBe('hello');
      expect(idFromTitle('_private_')).toBe('private');
    });

    it('gives an empty id for a title without letters or digits', () => {
      expect(idFromTitle('?!, & %')).toBe('');
      expect(idFromTitle('')).toBe('');
    });
  });

  describe('idFromFilename', () => {
    it('keeps an extension of up to 4 letters or digits', () => {
      expect(idFromFilename('photo.png')).toBe('photo.png');
      expect(idFromFilename('My Report (final).PDF')).toBe(
        'my-report-final.pdf',
      );
      expect(idFromFilename('archive.tar.gz')).toBe('archive-tar.gz');
      expect(idFromFilename('page.html')).toBe('page.html');
    });

    it('normalizes names without an extension like a title', () => {
      expect(idFromFilename('README')).toBe('readme');
      expect(idFromFilename('data.backup')).toBe('data-backup');
      expect(idFromFilename('.png')).toBe('png');
    });

    it('keeps the extension of a long name', () => {
      const id = idFromFilename(`${'lorem ipsum '.repeat(30)}.jpeg`);
      expect(id.length).toBeLessThanOrEqual(255);
      expect(id.endsWith('.jpeg')).toBe(true);
    });
  });
});
