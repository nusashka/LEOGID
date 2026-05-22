import type {
  CreateParams,
  DataProvider,
  DeleteParams,
  GetListParams,
  GetManyParams,
  GetManyReferenceParams,
  GetOneParams,
  Identifier,
  RaRecord,
  UpdateParams,
} from 'react-admin';
import { apiRequest } from './http';
import { ensureOpenApiOperation } from './openApiSchema';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
type WriteBody = 'json' | 'form';
type Operation = 'list' | 'show' | 'create' | 'update' | 'delete';

interface FileFieldConfig {
  create?: string;
  update?: string;
  multiple?: boolean;
}

interface ResourceConfig {
  paths: Partial<Record<Operation, string>>;
  openApiPaths?: Partial<Record<Operation, string>>;
  methods?: Partial<Record<Operation, Method>>;
  body?: WriteBody;
  autoCode?: boolean;
  writableFields?: string[];
  createOmitFields?: string[];
  updateOmitFields?: string[];
  fileFields?: Record<string, FileFieldConfig>;
  refetchAfterCreate?: boolean;
  refetchAfterUpdate?: boolean;
  normalize?: (record: unknown) => RaRecord;
}

type ResourceMap = Record<string, ResourceConfig>;

const classifierResource = (classifier: string): ResourceConfig => ({
  paths: {
    list: `/classifiers/${classifier}`,
    show: `/classifiers/${classifier}/{id}`,
    create: `/classifiers/${classifier}`,
    update: `/classifiers/${classifier}/{id}`,
    delete: `/classifiers/${classifier}/{id}`,
  },
  openApiPaths: {
    list: '/classifiers/{classifier}',
    show: '/classifiers/{classifier}/{id}',
    create: '/classifiers/{classifier}',
    update: '/classifiers/{classifier}/{id}',
    delete: '/classifiers/{classifier}/{id}',
  },
  methods: {
    delete: 'POST',
  },
  body: 'json',
  autoCode: true,
  writableFields: ['code', 'name', 'description'],
  refetchAfterUpdate: true,
});

const resources: ResourceMap = {
  zoo: {
    paths: {
      list: '/zoo/',
      show: '/zoo/{id}',
      create: '/zoo/',
      update: '/zoo/{id}',
      delete: '/zoo/{id}',
    },
    body: 'form',
    writableFields: [
      'name',
      'phone_num',
      'contact_info',
      'description',
      'city_id',
      'street_id',
      'house_id',
      'latitude',
      'longitude',
    ],
    fileFields: {
      icon: { create: 'file', update: 'icon' },
      gallery: { create: 'gallery', multiple: true },
    },
  },
  animals: {
    paths: {
      list: '/animals/',
      show: '/animals/{id}',
      create: '/animals/',
      update: '/animals/{id}',
      delete: '/animals/{id}',
    },
    body: 'form',
    writableFields: ['kind_id', 'name', 'description_short', 'zoo_id'],
    fileFields: {
      icon: { create: 'icon', update: 'icon' },
    },
  },
  characteristics: {
    paths: {
      list: '/characteristics/',
      create: '/characteristics/',
      update: '/characteristics/{id}',
      delete: '/characteristics/{id}',
    },
    body: 'form',
    writableFields: ['name', 'unit', 'zoo_id'],
    fileFields: {
      icon: { create: 'icon', update: 'icon' },
    },
  },
  descriptions: {
    paths: {
      list: '/description/',
      show: '/description/{id}',
      create: '/description/',
      update: '/description/{id}',
      delete: '/description/{id}',
    },
    body: 'form',
    writableFields: ['animal_id', 'kind_id', 'name', 'age_category_id', 'text'],
    updateOmitFields: ['animal_id', 'kind_id'],
    refetchAfterCreate: true,
  },
  audio: {
    paths: {
      list: '/audio/',
      show: '/audio/{id}',
      create: '/audio/',
      update: '/audio/{id}',
      delete: '/audio/{id}/file',
    },
    openApiPaths: {
      delete: '/audio/{id}/file',
    },
    body: 'form',
    writableFields: ['animal_id', 'name', 'age_category_id', 'description', 'order'],
    updateOmitFields: ['animal_id'],
    fileFields: {
      audio_file: { create: 'audio_file', update: 'audio_file' },
    },
  },
  photos: {
    paths: {
      list: '/photos/',
      show: '/photos/{photo_id}',
      create: '/photos/',
      delete: '/photos/{photo_id}',
    },
    openApiPaths: {
      show: '/photos/{photo_id}',
      delete: '/photos/{photo_id}',
    },
    body: 'form',
    writableFields: ['content_type', 'object_id', 'description'],
    fileFields: {
      file: { create: 'file' },
    },
  },
  quizzes: {
    paths: {
      list: '/quiz/',
      show: '/quiz/{id}',
      create: '/quiz/',
      update: '/quiz/{id}',
      delete: '/quiz/{id}',
    },
    body: 'form',
    writableFields: ['title', 'description', 'age_category_id', 'animal_id', 'is_active'],
    fileFields: {
      icon: { create: 'icon', update: 'icon' },
    },
  },
  questions: {
    paths: {
      list: '/quiz/questions',
      show: '/quiz/questions/{id}',
      create: '/quiz/{quiz_id}/questions',
      update: '/quiz/questions/{id}',
      delete: '/quiz/questions/{id}',
    },
    body: 'json',
    writableFields: [
      'quiz_id',
      'text',
      'question_type_id',
      'answers',
      'correct_answers',
      'explanation',
      'hint',
      'points',
      'order',
      'is_active',
    ],
    createOmitFields: ['quiz_id'],
    updateOmitFields: ['quiz_id'],
  },
  ageCategories: classifierResource('AgeCategory'),
  cities: classifierResource('City'),
  streets: classifierResource('Street'),
  houses: classifierResource('House'),
  kinds: classifierResource('Kind'),
  questionTypes: classifierResource('QuestionType'),
};

const defaultMethods: Record<Operation, Method> = {
  list: 'GET',
  show: 'GET',
  create: 'POST',
  update: 'PUT',
  delete: 'DELETE',
};

function getConfig(resource: string): ResourceConfig {
  const config = resources[resource];
  if (!config) {
    throw new Error(`Неизвестный ресурс: ${resource}`);
  }

  return config;
}

function operationPath(config: ResourceConfig, operation: Operation): string {
  const path = config.paths[operation];
  if (!path) {
    throw new Error(`Операция ${operation} не поддержана для ресурса`);
  }

  return path;
}

async function ensureOperation(config: ResourceConfig, operation: Operation): Promise<void> {
  const method = config.methods?.[operation] || defaultMethods[operation];
  const openApiPath = config.openApiPaths?.[operation] || operationPath(config, operation);
  await ensureOpenApiOperation(openApiPath, method);
}

function interpolatePath(path: string, data: Record<string, unknown> = {}, id?: Identifier): string {
  return path.replace(/\{([^}]+)\}/g, (_, key: string) => {
    if (key in data && data[key] != null) {
      return encodeURIComponent(String(data[key]));
    }

    if (id != null) {
      return encodeURIComponent(String(id));
    }

    throw new Error(`Не хватает параметра пути ${key}`);
  });
}

function hasValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== '';
}

function appendFormValue(formData: FormData, key: string, value: unknown): void {
  if (!hasValue(value)) {
    return;
  }

  if (key === 'contact_info' && typeof value !== 'string') {
    formData.append(key, JSON.stringify(value));
    return;
  }

  formData.append(key, String(value));
}

function extractFiles(value: unknown): File[] {
  if (!value) {
    return [];
  }

  if (value instanceof File) {
    return [value];
  }

  if (Array.isArray(value)) {
    return value.flatMap(extractFiles);
  }

  if (typeof value === 'object' && 'rawFile' in value) {
    const rawFile = (value as { rawFile?: unknown }).rawFile;
    return rawFile instanceof File ? [rawFile] : [];
  }

  return [];
}

function buildFormData(
  data: Record<string, unknown>,
  config: ResourceConfig,
  operation: 'create' | 'update',
): FormData {
  const formData = new FormData();
  const omitFields = new Set(operation === 'create' ? config.createOmitFields : config.updateOmitFields);

  (config.writableFields || []).forEach((field) => {
    if (!omitFields.has(field)) {
      appendFormValue(formData, field, data[field]);
    }
  });

  Object.entries(config.fileFields || {}).forEach(([source, fieldConfig]) => {
    const target = fieldConfig[operation];
    if (!target) {
      return;
    }

    extractFiles(data[source]).forEach((file) => {
      formData.append(target, file);
    });
  });

  return formData;
}

function buildJsonBody(
  data: Record<string, unknown>,
  config: ResourceConfig,
  operation: 'create' | 'update',
): string {
  const omitFields = new Set(operation === 'create' ? config.createOmitFields : config.updateOmitFields);
  const body: Record<string, unknown> = {};

  (config.writableFields || []).forEach((field) => {
    if (!omitFields.has(field) && hasValue(data[field])) {
      body[field] = config.autoCode && field === 'code'
        ? String(data[field])
        : data[field];
    }
  });

  return JSON.stringify(body);
}

function buildBody(
  data: Record<string, unknown>,
  config: ResourceConfig,
  operation: 'create' | 'update',
): BodyInit {
  return config.body === 'form'
    ? buildFormData(data, config, operation)
    : buildJsonBody(data, config, operation);
}

async function getNextClassifierCode(config: ResourceConfig): Promise<string> {
  const path = operationPath(config, 'list');
  const records = normalizeMany(await apiRequest<unknown>(path), config);

  const nextCode = records.reduce((maxCode, record) => {
    const code = Number((record as Record<string, unknown>).code);
    return Number.isFinite(code) ? Math.max(maxCode, code) : maxCode;
  }, 0) + 1;

  return String(nextCode);
}

async function withGeneratedCode(
  data: Record<string, unknown>,
  config: ResourceConfig,
): Promise<Record<string, unknown>> {
  if (!config.autoCode || hasValue(data.code)) {
    return data;
  }

  return {
    ...data,
    code: await getNextClassifierCode(config),
  };
}

function nestedId(value: unknown): Identifier | undefined {
  if (value && typeof value === 'object' && 'id' in value) {
    return (value as { id: Identifier }).id;
  }

  if (typeof value === 'string' || typeof value === 'number') {
    return value;
  }

  return undefined;
}

function nestedName(value: unknown): string | undefined {
  if (value && typeof value === 'object') {
    const record = value as { name?: unknown; title?: unknown };
    if (typeof record.name === 'string') {
      return record.name;
    }
    if (typeof record.title === 'string') {
      return record.title;
    }
  }

  return undefined;
}

function normalizeRecord(record: unknown): RaRecord {
  if (!record || typeof record !== 'object') {
    return { id: String(record ?? '') };
  }

  const item = { ...(record as Record<string, unknown>) } as RaRecord;
  const relations = [
    ['kind', 'kind_id', 'kind_name'],
    ['zoo', 'zoo_id', 'zoo_name'],
    ['city', 'city_id', 'city_name'],
    ['street', 'street_id', 'street_name'],
    ['house', 'house_id', 'house_name'],
    ['age_category', 'age_category_id', 'age_category_name'],
    ['question_type', 'question_type_id', 'question_type_name'],
  ] as const;

  relations.forEach(([source, idField, nameField]) => {
    const value = item[source];
    const id = nestedId(value);
    const name = nestedName(value);

    if (id !== undefined) {
      item[idField] = id;
    }
    if (name !== undefined) {
      item[nameField] = name;
    }
  });

  if (item.id == null) {
    item.id = crypto.randomUUID();
  }

  return item;
}

function normalizeMany(data: unknown, config: ResourceConfig): RaRecord[] {
  const normalize = config.normalize || normalizeRecord;
  if (!Array.isArray(data)) {
    return [];
  }

  return data.map(normalize);
}

function normalizeOne(data: unknown, config: ResourceConfig): RaRecord {
  const normalize = config.normalize || normalizeRecord;
  return normalize(data);
}

function getComparableValue(record: RaRecord, field: string): string | number | boolean | null {
  const value = (record as Record<string, unknown>)[field];

  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  if (value == null) {
    return null;
  }

  return String(value);
}

function sortRecords(records: RaRecord[], params: GetListParams): RaRecord[] {
  const sort = params.sort;
  if (!sort?.field) {
    return records;
  }

  const direction = sort.order === 'DESC' ? -1 : 1;
  return [...records].sort((a, b) => {
    const left = getComparableValue(a, sort.field);
    const right = getComparableValue(b, sort.field);

    if (left == null && right == null) {
      return 0;
    }
    if (left == null) {
      return -1 * direction;
    }
    if (right == null) {
      return direction;
    }

    return String(left).localeCompare(String(right), 'ru', { numeric: true }) * direction;
  });
}

function applyQuickSearch(records: RaRecord[], q: unknown): RaRecord[] {
  if (!q || typeof q !== 'string') {
    return records;
  }

  const query = q.trim().toLowerCase();
  if (!query) {
    return records;
  }

  return records.filter((record) =>
    Object.values(record).some((value) =>
      typeof value === 'string' ? value.toLowerCase().includes(query) : false,
    ),
  );
}

function getQuery(filter: Record<string, unknown> = {}): string {
  const params = new URLSearchParams();

  Object.entries(filter).forEach(([key, value]) => {
    if (key === 'q' || !hasValue(value)) {
      return;
    }
    params.set(key, String(value));
  });

  const query = params.toString();
  return query ? `?${query}` : '';
}

async function findCreatedRecord(
  resource: string,
  config: ResourceConfig,
  data: Record<string, unknown>,
): Promise<RaRecord | null> {
  const filter: Record<string, unknown> = {};

  if (resource === 'descriptions') {
    ['name', 'kind_id', 'age_category_id', 'animal_id'].forEach((field) => {
      if (hasValue(data[field])) {
        filter[field] = data[field];
      }
    });
  } else {
    return null;
  }

  const path = `${operationPath(config, 'list')}${getQuery(filter)}`;
  const list = normalizeMany(await apiRequest<unknown>(path), config);

  return list.sort((a, b) => Number(b.id) - Number(a.id))[0] || null;
}

async function getList(resource: string, params: GetListParams) {
  const config = getConfig(resource);
  await ensureOperation(config, 'list');

  const path = `${operationPath(config, 'list')}${getQuery(params.filter)}`;
  const response = await apiRequest<unknown>(path);
  const searched = applyQuickSearch(normalizeMany(response, config), params.filter?.q);
  const sorted = sortRecords(searched, params);
  const page = params.pagination?.page || 1;
  const perPage = params.pagination?.perPage || sorted.length || 25;
  const start = (page - 1) * perPage;

  return {
    data: sorted.slice(start, start + perPage),
    total: sorted.length,
  };
}

async function getOne(resource: string, params: GetOneParams) {
  const config = getConfig(resource);
  if (!config.paths.show) {
    const list = await getList(resource, {
      filter: { id: params.id },
      pagination: { page: 1, perPage: 1 },
      sort: { field: 'id', order: 'ASC' },
      meta: params.meta,
    });
    const record = list.data.find((item) => String(item.id) === String(params.id)) || list.data[0];

    if (!record) {
      throw new Error(`Запись ${resource}#${params.id} не найдена`);
    }

    return { data: record };
  }

  await ensureOperation(config, 'show');
  const path = interpolatePath(operationPath(config, 'show'), {}, params.id);
  return {
    data: normalizeOne(await apiRequest<unknown>(path), config),
  };
}

async function create(resource: string, params: CreateParams) {
  const config = getConfig(resource);
  await ensureOperation(config, 'create');

  const data = await withGeneratedCode(params.data as Record<string, unknown>, config);
  const path = interpolatePath(operationPath(config, 'create'), data);
  const method = config.methods?.create || defaultMethods.create;
  const response = normalizeOne(
    await apiRequest<unknown>(path, {
      method,
      body: buildBody(data, config, 'create'),
    }),
    config,
  );

  if (config.refetchAfterCreate || !response.id) {
    const created = await findCreatedRecord(resource, config, data);
    if (created) {
      return { data: created };
    }
  }

  return { data: response };
}

async function update(resource: string, params: UpdateParams) {
  const config = getConfig(resource);
  await ensureOperation(config, 'update');

  const data = params.data as Record<string, unknown>;
  const path = interpolatePath(operationPath(config, 'update'), data, params.id);
  const method = config.methods?.update || defaultMethods.update;
  const response = normalizeOne(
    await apiRequest<unknown>(path, {
      method,
      body: buildBody(data, config, 'update'),
    }),
    config,
  );

  if (config.refetchAfterUpdate || !response.id) {
    return getOne(resource, { id: params.id, meta: params.meta });
  }

  return { data: response };
}

async function deleteOne(resource: string, params: DeleteParams) {
  const config = getConfig(resource);
  await ensureOperation(config, 'delete');

  const path = interpolatePath(operationPath(config, 'delete'), {}, params.id);
  const method = config.methods?.delete || defaultMethods.delete;
  await apiRequest(path, { method });

  return {
    data: (params.previousData as RaRecord | undefined) || ({ id: params.id } as RaRecord),
  };
}

export const leogidDataProvider = {
  getList,
  getOne,

  async getMany(resource: string, params: GetManyParams) {
    const list = await getList(resource, {
      filter: {},
      pagination: { page: 1, perPage: 10000 },
      sort: { field: 'id', order: 'ASC' },
      meta: params.meta,
    });
    const ids = new Set(params.ids.map(String));

    return {
      data: list.data.filter((record) => ids.has(String(record.id))),
    };
  },

  async getManyReference(resource: string, params: GetManyReferenceParams) {
    return getList(resource, {
      filter: {
        ...params.filter,
        [params.target]: params.id,
      },
      pagination: params.pagination,
      sort: params.sort,
      meta: params.meta,
    });
  },

  create,
  update,

  async updateMany(resource: string, params: { ids: Identifier[]; data: Record<string, unknown>; meta?: unknown }) {
    const results = await Promise.all(
      params.ids.map((id: Identifier) =>
        update(resource, {
          id,
          data: params.data,
          previousData: undefined,
          meta: params.meta,
        }),
      ),
    );

    return { data: results.map((result) => result.data.id) };
  },

  delete: deleteOne,

  async deleteMany(resource: string, params: { ids: Identifier[]; meta?: unknown }) {
    await Promise.all(
      params.ids.map((id: Identifier) =>
        deleteOne(resource, {
          id,
          previousData: undefined,
          meta: params.meta,
        }),
      ),
    );

    return { data: params.ids };
  },
} as unknown as DataProvider;
