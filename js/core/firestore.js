// ترميز قيم Firestore REST (نقي وقابل للاختبار)
// يحوّل كائنات JS إلى { fields } والعكس، ويبني استعلامات وكتابات ذرّية.

export const F = {
  str: (v) => ({ stringValue: String(v ?? '') }),
  int: (v) => ({ integerValue: String(Math.round(Number(v) || 0)) }),
  num: (v) => ({ doubleValue: Number(v) || 0 }),
  bool: (v) => ({ booleanValue: !!v }),
  ts: (v = Date.now()) => ({ timestampValue: new Date(v).toISOString() }),
  arr: (list = []) => ({ arrayValue: { values: list.map(toValue) } }),
  map: (obj = {}) => ({ mapValue: { fields: toFields(obj) } }),
  null: () => ({ nullValue: null }),
};

export function toValue(v) {
  if (v === null || v === undefined) return F.null();
  if (typeof v === 'boolean') return F.bool(v);
  if (typeof v === 'number') return Number.isInteger(v) ? F.int(v) : F.num(v);
  if (typeof v === 'string') return F.str(v);
  if (Array.isArray(v)) return F.arr(v);
  if (typeof v === 'object') return F.map(v);
  return F.str(v);
}

export const toFields = (obj = {}) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined).map(([k, v]) => [k, toValue(v)]));

export function fromValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('nullValue' in v) return null;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('timestampValue' in v) return v.timestampValue;
  if ('referenceValue' in v) return v.referenceValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  if ('mapValue' in v) return fromFields(v.mapValue.fields || {});
  return null;
}

export const fromFields = (fields = {}) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fromValue(v)]));

/** بيانات مستند Firestore REST → كائن JS مع id */
export function parseDoc(doc) {
  if (!doc?.name) return null;
  return { id: doc.name.split('/').pop(), ...fromFields(doc.fields || {}) };
}

export const collectionUrl = (projectId, path, databaseId = '(default)') => {
  const parts = String(path).split('/');
  // مقاطع مثل :commit و :runQuery تبقى كما هي (لا تُرمَّز)
  const encoded = parts.map((seg, i) => (seg.startsWith(':') && i === parts.length - 1 ? seg : encodeURIComponent(seg)));
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/${encoded.join('/')}`;
};

/** جسم استعلام: ترتيب تنازلي بحد أقصى */
export function queryBody({ collection, orderBy, limit = 50, where } = {}) {
  const q = { from: [{ collectionId: collection }], limit };
  if (orderBy) q.orderBy = [{ field: { fieldPath: orderBy }, direction: 'DESCENDING' }];
  if (where) q.where = where;
  return { structuredQuery: q };
}

/** كتابة تحديث كامل لمستند */
export const updateWrite = (path, fields, databaseId = '(default)') => ({
  update: { name: `projects/-/databases/${databaseId}/documents/${path}`, fields: toFields(fields) },
});

/** كتابة تحديث جزئي بحقول محددة */
export function patchWrite(path, fields, databaseId = '(default)') {
  const keys = Object.keys(fields);
  return {
    update: { name: `projects/-/databases/${databaseId}/documents/${path}`, fields: toFields(fields) },
    updateMask: { fieldPaths: keys },
  };
}

/** زيادة ذرّية لحقل رقمي */
export const incrementTransform = (path, field, delta, databaseId = '(default)') => ({
  transform: {
    document: `projects/-/databases/${databaseId}/documents/${path}`,
    fieldTransforms: [{ fieldPath: field, increment: { integerValue: String(Math.round(delta)) } }],
  },
});

/** إضافة عنصر إلى مصفوفة دون تكرار (ذرّية) */
export const appendTransform = (path, field, value, databaseId = '(default)') => ({
  transform: {
    document: `projects/-/databases/${databaseId}/documents/${path}`,
    fieldTransforms: [{ fieldPath: field, appendMissingElements: { values: [toValue(value)] } }],
  },
});

/** إزالة كل مطابقات قيمة من مصفوفة (ذرّية) */
export const removeTransform = (path, field, value, databaseId = '(default)') => ({
  transform: {
    document: `projects/-/databases/${databaseId}/documents/${path}`,
    fieldTransforms: [{ fieldPath: field, removeAllFromArray: { values: [toValue(value)] } }],
  },
});
