/**
 * Objection Base Model.
 * @module models/_model/_model
 */

// Type imports
import type { Request, VocabularyTerm } from '../../types';

// External imports
import { difference, uniqBy } from 'es-toolkit/array';
import { isEmpty, isObject } from 'es-toolkit/compat';
import { mapKeys, omit } from 'es-toolkit/object';
import type { Knex } from 'knex';
import { Model as ObjectionModel } from 'objection';

// Internal imports
import { Collection } from '../../collections/_collection/_collection';
import config from '../../helpers/config/config';
import { formatAttribute } from '../../helpers/format/format';
import { knex } from '../../helpers/knex/knex';
import { log } from '../../helpers/log/log';
import { mapAsync, removeUndefined } from '../../helpers/utils/utils';

// Give the knex instance to objection.
ObjectionModel.knex(knex);

interface WhereClause {
  [key: string]: any;
}

interface OrderOption {
  column?: string;
  reverse?: boolean;
  values?: string[];
}

interface QueryOptions {
  order?: string | OrderOption | string[];
  limit?: number;
  offset?: number;
  related?: string | string[];
  select?: string[];
  [key: string]: any;
}

/**
 * Base model used to extend models from.
 * @class Model
 * @extends ObjectionModel
 */
export class Model extends ObjectionModel {
  static collection = Collection;

  // Declare properties.
  declare id: string;
  declare title: string;

  /**
   * Returns JSON data.
   * @method toJson
   * @param {Request} req Request object.
   * @returns {Json} JSON object.
   */
  toJson(_req?: Request): any {
    return this.toJSON();
  }

  /**
   * Build a query
   * @method buildQuery
   * @static
   * @param {WhereClause} where Where clause.
   * @param {QueryOptions} options Options for the query.
   * @param {Knex.Transaction} trx Transaction object.
   * @returns {Knex.QueryBuilder} Query builder.
   */
  static buildQuery(
    where: WhereClause = {},
    options: QueryOptions = {},
    trx?: Knex.Transaction,
  ): any {
    let query = this.query(trx);

    /**
     * Add where
     * Possible options are:
     * { id: 0 }                                // Search by field
     * { "json->>'title'": 'News'}              // Search in json field
     * { title: ['like', 'News'] }              // Override operator
     * { title: ['raw', 'similarity > 0.75'] }  // Use raw SQL
     * { a: ['raw', '"a" > ?', [0.75]] }       // Use raw SQL with bindings
     * { roles: ['=', ['Reader', 'Editor']] }   // Search by values
     */
    if (where) {
      mapKeys(where, (value: any, key: string | number) => {
        // user and group are reserved words so need to be wrapper in quotes
        const attribute = formatAttribute(`${key}`);
        let operator = Array.isArray(value) ? value[0] : '=';
        const values = Array.isArray(value) ? value[1] : value;
        let valueWrapper =
          Array.isArray(values) && operator !== '&&' ? 'any(?)' : '?';
        if (Array.isArray(values) && operator === 'all') {
          operator = '=';
          valueWrapper = 'all(?)';
        }
        if (operator === '@@') {
          valueWrapper = "to_tsquery('nick', ?)";
        }
        if (values === null) {
          query =
            operator === 'is not'
              ? query.whereNotNull(`${key}`)
              : query.whereNull(`${key}`);
        } else if (operator === 'raw') {
          query =
            Array.isArray(value) && value.length > 2
              ? query.whereRaw(values, value[2])
              : query.whereRaw(values);
        } else {
          query = query.whereRaw(`${attribute} ${operator} ${valueWrapper}`, [
            values,
          ]);
        }
        return key;
      });
    }

    /**
     * Add order by
     * Possible options are:
     * 'title'                            // Sort by title column
     * { column: 'title' }                // Sort by title column
     * { column: 'title', reverse: true } // Reverse sort
     * { column: 'title', values: [...] } // Sort by fixed values
     */
    if (options.order) {
      // Check if default order
      if (typeof options.order === 'string') {
        query = query.orderByRaw(formatAttribute(options.order));
      } else if (Array.isArray(options.order)) {
        query = query.orderBy(
          (options.order as string[]).map((order: string) => ({
            column: order,
          })),
        );
      } else {
        let order = '';
        const orderOption = options.order as OrderOption;
        // Check if values are defined
        if (orderOption.values) {
          order = `case ${orderOption.values
            .map(
              (value: string, index: number) =>
                `when ${orderOption.column} = '${value}' then ${index}`,
            )
            .join(' ')} end`;
        } else {
          // Order by column
          order = formatAttribute(orderOption.column || '');
        }
        query = query.orderByRaw(
          `${order}${orderOption.reverse ? ' DESC' : ''}`,
        );
      }
    }

    // Add paging options
    if (options.limit) {
      query = query.limit(
        Math.min(
          config.settings.requestLimit?.batch || 1000,
          Math.max(1, parseInt(String(options.limit), 10) || 1),
        ),
      );
    }
    if (options.offset) {
      query = query.offset(parseInt(String(options.offset), 10) || 0);
    }

    // Add related
    if (options.related) {
      query = query.withGraphFetched(options.related);
    }

    // Add select
    if (options.select) {
      query = query.select(...options.select);
    }

    // Return query
    return query;
  }

  /**
   * Add related items to the model.
   * @method fetchRelated
   * @param {string} graph Related graph.
   * @param {Knex.Transaction} trx Transaction object.
   */
  async fetchRelated(graph: string, trx?: Knex.Transaction): Promise<void> {
    // Get current keys
    const curKeys = Object.keys(this);

    // Fetch related
    const related = await this.$fetchGraph(graph, { transaction: trx });

    // Get new keys
    const newKeys = difference(Object.keys(related), curKeys);

    // Assign new props
    newKeys.map((key: string) => ((this as any)[key] = (related as any)[key]));
  }

  /**
   * Fetch all items.
   * @method fetchAll
   * @static
   * @param {WhereClause} where Where clause.
   * @param {QueryOptions} options Options for the query.
   * @param {Knex.Transaction} trx Transaction object.
   * @returns {Promise<any>} Collection of models.
   */
  static async fetchAll(
    where: WhereClause = {},
    options: QueryOptions = {},
    trx?: Knex.Transaction,
  ): Promise<any> {
    const models = await this.buildQuery(where, options, trx);
    return new this.collection(models);
  }

  /**
   * Fetch one item.
   * @method fetchOne
   * @static
   * @param {WhereClause} where Where clause.
   * @param {QueryOptions} options Options for the query.
   * @param {Knex.Transaction} trx Transaction object.
   * @returns {Promise<Model>} Model of the item.
   */
  static async fetchOne(
    where: WhereClause = {},
    options: QueryOptions = {},
    trx?: Knex.Transaction,
  ): Promise<any> {
    return await this.buildQuery(where, options, trx).first();
  }

  /**
   * Fetch by id.
   * @method fetchById
   * @static
   * @param {string} id Id to be searched for
   * @param {QueryOptions} options Options for the query.
   * @param {Knex.Transaction} trx Transaction object.
   * @returns {Promise<Model>} Model of the item.
   */
  static async fetchById(
    id: string,
    options: QueryOptions = {},
    trx?: Knex.Transaction,
  ): Promise<any> {
    return await this.buildQuery({}, options, trx).findById(id);
  }

  /**
   * Delete model
   * @method delete
   * @param {Knex.Transaction} trx Transaction object.
   * @returns {Promise<void>} Promise resolved when model deleted.
   */
  async delete(trx?: Knex.Transaction): Promise<void> {
    await this.$query(trx).delete();
  }

  /**
   * Delete by where.
   * @method delete
   * @static
   * @param {WhereClause} where Where clause.
   * @param {Knex.Transaction} trx Transaction object.
   * @returns {Promise<number>} Amount deleted
   */
  static async delete(
    where: WhereClause,
    trx?: Knex.Transaction,
  ): Promise<number> {
    return await this.query(trx).delete().where(where);
  }

  /**
   * Delete by id.
   * @method deleteById
   * @static
   * @param {string} id Id to be deleted
   * @param {Knex.Transaction} trx Transaction object.
   * @returns {Promise<boolean>} True if model deleted.
   */
  static async deleteById(
    id: string,
    trx?: Knex.Transaction,
  ): Promise<boolean> {
    const numDeleted = await this.query(trx).deleteById(id);
    return numDeleted > 0;
  }

  /**
   * Create new model.
   * @method create
   * @static
   * @param {any} data Model data.
   * @param {QueryOptions} options Options for the query.
   * @param {Knex.Transaction} trx Transaction object.
   * @returns {Promise<Model>} Model of the inserted record
   */
  static async create(
    data: any,
    _options: QueryOptions = {},
    trx?: Knex.Transaction,
  ): Promise<any> {
    const relations = Object.keys(this.getRelations());
    const own = omit(data, relations);
    const model = await this.query(trx).insertAndFetch(own);
    await mapAsync(relations, async (related: string) => {
      if (data[related] && Array.isArray(data[related])) {
        await mapAsync(
          data[related],
          async (item: any) =>
            await model.$relatedQuery(related, trx).relate(item),
        );
      }
    });
    return model;
  }

  /**
   * Create related in model.
   * @method createRelated
   * @param {string} related Related field.
   * @param {any} data Model data.
   * @param {Knex.Transaction} trx Transaction object.
   * @returns {Promise<Model>} Model of the inserted record
   */
  async createRelated(
    related: string,
    data: any,
    trx?: Knex.Transaction,
  ): Promise<any> {
    return await this.$relatedQuery(related, trx).insertGraph(data);
  }

  /**
   * Create related in model and fetch it.
   * @method createRelatedAndFetch
   * @param {string} related Related field.
   * @param {any} data Model data.
   * @param {Knex.Transaction} trx Transaction object.
   * @returns {Promise<Model>} Model of the inserted record
   */
  async createRelatedAndFetch(
    related: string,
    data: any,
    trx?: Knex.Transaction,
  ): Promise<any> {
    return await this.$relatedQuery(related, trx).insertGraphAndFetch(data);
  }

  /**
   * Update model.
   * @method update
   * @param {any} data Model data.
   * @param {Knex.Transaction} trx Transaction object.
   */
  async update(data: any, trx?: Knex.Transaction): Promise<void> {
    await this.$query(trx).patch(data);
  }

  /**
   * Update and fetch model.
   * @method updateAndFetch
   * @param {any} data Model data.
   * @param {Knex.Transaction} trx Transaction object.
   */
  async updateAndFetch(data: any, trx?: Knex.Transaction): Promise<void> {
    await this.$query(trx).patchAndFetch(data);
  }

  /**
   * Update model.
   * @method update
   * @static
   * @param {string} id Id of the model.
   * @param {any} data Model data.
   * @param {Knex.Transaction} trx Transaction object.
   * @returns {Promise<Model>} Model of the updated record
   */
  static async update(
    id: string,
    data: any,
    trx?: Knex.Transaction,
  ): Promise<any> {
    const relationObjects = this.getRelations();
    const relations = Object.keys(relationObjects);
    const own = removeUndefined(omit(data, relations));
    let model;
    if (isEmpty(own)) {
      model = await this.fetchById(id, {}, trx);
    } else {
      model = await this.query(trx).updateAndFetchById(id, own);
    }
    await Promise.all(
      relations.map(async (related: string) => {
        const value = data[related];
        if (!Array.isArray(value) && !isObject(value)) return;
        const relation = relationObjects[related];
        const column = relation.relatedProp.cols[0];

        // Errors are not caught: a failed query aborts the transaction, which
        // would discard the whole update without an error
        if (Array.isArray(value)) {
          await model.$relatedQuery(related, trx).unrelate();
          await Promise.all(
            uniqBy(value, (item: any) => item?.[column] ?? item).map(
              (item: any) => model.$relatedQuery(related, trx).relate(item),
            ),
          );
        } else {
          const held = (await model.$relatedQuery(related, trx)).map(
            (item: any) => item[column],
          );
          await Promise.all(
            Object.entries(value).map(async ([key, enabled]) => {
              if (!enabled) {
                await model
                  .$relatedQuery(related, trx)
                  .unrelate()
                  .where({
                    [`${relation.relatedModelClass.tableName}.${column}`]: key,
                  });
              } else if (!held.includes(key)) {
                await model.$relatedQuery(related, trx).relate(key);
              }
            }),
          );
        }
      }),
    );
    return model;
  }

  /**
   * Find the ids which don't exist.
   * @method findUnknownIds
   * @param {string[]|Object} value List of ids, or an object with the ids as
   * keys and a boolean to add or remove them.
   * @param {Object} trx Transaction object.
   * @returns {Promise<string[]>} Ids to add which don't exist.
   */
  static async findUnknownIds(
    value: any,
    trx?: Knex.Transaction,
  ): Promise<string[]> {
    const ids: string[] = Array.isArray(value)
      ? value
      : Object.keys(value || {}).filter((key) => value[key]);
    if (ids.length === 0) return [];
    const known = await this.fetchAll({ id: ['=', ids] }, {}, trx);
    return difference(
      ids,
      known.map((item: any) => item.id),
    );
  }

  /**
   * Return a vocabulary term.
   * @method getVocabularyTerm
   * @param {Request} req Request object.
   * @returns {VocabularyTerm} Vocabulary term.
   */
  getVocabularyTerm(req: Request): VocabularyTerm {
    return {
      title: req.i18n(this.title),
      token: this.id,
    };
  }
}
