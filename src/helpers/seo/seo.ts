/**
 * SEO helper.
 * @module helpers/seo/seo
 */

/**
 * Check if search engines should not index a document: its type has the
 * `seo` behavior and `seo_noindex` is set, like kitconcept.seo.
 * @method isNoindex
 * @param {Object} document Document.
 * @param {Object} type Type of the document.
 * @returns {boolean} True if the document should not be indexed.
 */
export function isNoindex(document?: any, type?: any): boolean {
  return (
    !!document?.json?.seo_noindex && !!type?.schema?.behaviors?.includes('seo')
  );
}
