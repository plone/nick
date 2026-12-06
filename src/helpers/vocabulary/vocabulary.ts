/**
 * Vocabulary helper.
 * @module helpers/vocabulary/vocabulary
 */

// Type imports
import type { Knex } from 'knex';
import type { Property, Request, Schema, VocabularyTerm } from '../../types';

// Internal imports
import models from '../../models';
import vocabularies from '../../vocabularies';

/**
 * Get the name of the vocabulary of a property, from its `@id`, which can be
 * a name or the url of the vocabulary.
 * @method getVocabularyName
 * @param {Property} property Property with a vocabulary.
 * @returns {string|undefined} Name of the vocabulary.
 */
function getVocabularyName(property: Property | undefined): string | undefined {
  const id = property?.vocabulary?.['@id'];
  return typeof id === 'string' && id !== ''
    ? id.split('/@vocabularies/').pop()
    : undefined;
}

/**
 * Get the terms of a vocabulary, registered or stored by a profile.
 * @method getVocabularyTerms
 * @param {string} name Name of the vocabulary.
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<VocabularyTerm[]>} The terms, empty if not found.
 */
export async function getVocabularyTerms(
  name: string,
  req: Request,
  trx: Knex.Transaction,
): Promise<VocabularyTerm[]> {
  if (vocabularies.exists(name)) {
    const terms: any = await vocabularies.get(name)(req, trx);
    return Array.isArray(terms) ? terms : terms?.items || [];
  }
  const Vocabulary = models.get('Vocabulary');
  const vocabulary = await Vocabulary.fetchById(name, {}, trx);
  return vocabulary?.items || [];
}

/**
 * Get the terms of the items of a list property, from its vocabulary or its
 * choices.
 * @method getItemTerms
 * @param {Property} items Property of the items of the list.
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<VocabularyTerm[]|undefined>} The terms, undefined if the
 * items have no vocabulary or choices.
 */
async function getItemTerms(
  items: Property | undefined,
  req: Request,
  trx: Knex.Transaction,
): Promise<VocabularyTerm[] | undefined> {
  if (Array.isArray(items?.choices)) {
    return items.choices.map(([token, title]: [string, string]) => ({
      token,
      title,
    }));
  }
  const name = getVocabularyName(items);
  return name ? getVocabularyTerms(name, req, trx) : undefined;
}

/**
 * Serialize the tokens of the lists with a vocabulary or choices as terms
 * (`{ token, title }`), like plone.restapi does for control panels. A token
 * which is not in the vocabulary gets the token as title.
 * @method serializeListTerms
 * @param {Object} data Field values.
 * @param {Schema} schema Schema object.
 * @param {Request} req Request object.
 * @param {Knex.Transaction} trx Transaction object.
 * @returns {Promise<Object>} Field values with the lists as terms.
 */
export async function serializeListTerms(
  data: Record<string, any>,
  schema: Schema,
  req: Request,
  trx: Knex.Transaction,
): Promise<Record<string, any>> {
  const properties: Record<string, Property> = schema?.properties || {};
  const result = { ...data };
  for (const field of Object.keys(result)) {
    const property = properties[field];
    if (property?.type !== 'array' || !Array.isArray(result[field])) {
      continue;
    }
    const terms = await getItemTerms(property.items, req, trx);
    if (!terms) {
      continue;
    }
    const titles = new Map(
      terms.map((term: VocabularyTerm) => [term.token, term.title]),
    );
    result[field] = result[field].map((token: any) =>
      typeof token === 'string'
        ? { token, title: titles.get(token) ?? token }
        : token,
    );
  }
  return result;
}
