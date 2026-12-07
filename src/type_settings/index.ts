/**
 * Type settings: the fieldsets which profiles add to the settings of the
 * content types in `@content-types`, like the `ITypeSettings` adapters of
 * plone.restapi.
 * @module type_settings
 */

// Type imports
import type { Knex } from 'knex';
import type { Property, Request } from '../types';

/**
 * A validation error of a field of the settings.
 */
export interface TypeSettingsError {
  field: string;
  message: string;
}

/**
 * A fieldset of the settings of the content types. Its values aren't stored
 * on the type: the fieldset reads and writes them where they are kept, like
 * the data of a control panel.
 */
export interface TypeSettingsFieldset {
  /** Id of the fieldset. */
  id: string;
  /** Fieldsets are listed by order after the core fieldsets, 100 if not set. */
  order?: number;
  /** Title of the fieldset, translated. */
  title: (req: Request) => string;
  /** The fields of the fieldset, translated, in their order. */
  properties: (req: Request) => Record<string, Property>;
  /** Ids of the fields which are required. */
  required?: string[];
  /** Get the values of a type. */
  read: (
    type: any,
    req: Request,
    trx: Knex.Transaction,
  ) => Promise<Record<string, any>>;
  /** Check the changed values, which are only fields of the fieldset. */
  validate?: (
    values: Record<string, any>,
    type: any,
    req: Request,
    trx: Knex.Transaction,
  ) => Promise<TypeSettingsError[]> | TypeSettingsError[];
  /** Store the changed values, after they were checked. */
  write: (
    type: any,
    values: Record<string, any>,
    req: Request,
    trx: Knex.Transaction,
  ) => Promise<void>;
  /** Remove the values of a type which is deleted. */
  remove?: (type: any, req: Request, trx: Knex.Transaction) => Promise<void>;
}

/**
 * A registry of the fieldsets of the settings of the content types.
 * @class TypeSettings
 */
class TypeSettings {
  public fieldsets: { [id: string]: TypeSettingsFieldset };
  static instance: TypeSettings;

  /**
   * Construct a TypeSettings.
   * @constructs TypeSettings
   */
  constructor() {
    this.fieldsets = {};

    if (!TypeSettings.instance) {
      TypeSettings.instance = this;
    }

    return TypeSettings.instance;
  }

  /**
   * Register a fieldset. A fieldset with the same id replaces it.
   * @param {TypeSettingsFieldset} fieldset The fieldset to register.
   */
  register(fieldset: TypeSettingsFieldset): void {
    this.fieldsets[fieldset.id] = fieldset;
  }

  /**
   * Unregister a fieldset.
   * @param {string} id Id of the fieldset.
   */
  unregister(id: string): void {
    delete this.fieldsets[id];
  }

  /**
   * Get the fieldsets, by order, then in the order they were registered.
   * @returns {TypeSettingsFieldset[]} The fieldsets.
   */
  getAll(): TypeSettingsFieldset[] {
    return Object.values(this.fieldsets)
      .map((fieldset, index) => ({ fieldset, index }))
      .sort(
        (a, b) =>
          (a.fieldset.order ?? 100) - (b.fieldset.order ?? 100) ||
          a.index - b.index,
      )
      .map(({ fieldset }) => fieldset);
  }
}

// Create an instance of the TypeSettings registry
const typeSettings = new TypeSettings();

// Export the instance
export default typeSettings;
