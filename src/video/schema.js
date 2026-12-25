'use strict';

function typeOf(value) {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number' && Number.isInteger(value)) return 'integer';
  return typeof value;
}

function resolvePointer(root, ref) {
  if (!ref || ref[0] !== '#') return null;
  if (ref === '#') return root;
  const parts = ref.slice(2).split('/').map((p) => p.replace(/~1/g, '/').replace(/~0/g, '~'));
  let node = root;
  for (const part of parts) {
    if (node === undefined || node === null) return undefined;
    node = node[part];
  }
  return node;
}

function validateAgainst(schema, value, options) {
  const opts = options || {};
  const root = opts.root || schema;
  const pointer = opts.pointer || '#';
  const errors = [];
  const push = (code, message, extra) => errors.push(Object.assign({ code, path: pointer, message }, extra || {}));

  if (schema === true || schema === undefined) return errors;
  if (schema === false) {
    push('false_schema', 'value is not allowed');
    return errors;
  }
  if (schema.$ref) {
    const target = resolvePointer(root, schema.$ref);
    if (target === undefined) {
      push('unresolved_ref', 'unresolved schema ref ' + schema.$ref);
      return errors;
    }
    return validateAgainst(target, value, { root, pointer });
  }

  const t = typeOf(value);
  if (schema.type) {
    const allowed = Array.isArray(schema.type) ? schema.type : [schema.type];
    const ok = allowed.some((expected) => {
      if (expected === 'number') return t === 'number' || t === 'integer';
      if (expected === 'integer') return t === 'integer';
      return t === expected;
    });
    if (!ok) {
      push('type', 'expected ' + allowed.join('|') + ', got ' + t);
      return errors;
    }
  }

  if (schema.enum && !schema.enum.some((v) => JSON.stringify(v) === JSON.stringify(value))) {
    push('enum', 'value must be one of ' + JSON.stringify(schema.enum));
  }
  if (schema.const !== undefined && JSON.stringify(schema.const) !== JSON.stringify(value)) {
    push('const', 'value must equal ' + JSON.stringify(schema.const));
  }

  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) push('minLength', 'string shorter than ' + schema.minLength);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) push('maxLength', 'string longer than ' + schema.maxLength);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) push('pattern', 'string does not match ' + schema.pattern);
    if (schema.format === 'hex') {
      if (!/^#[0-9a-fA-F]{6}$/.test(value)) push('format', 'expected #RRGGBB', { value });
    }
  }

  if (typeof value === 'number') {
    if (!isFinite(value)) push('finite', 'number must be finite');
    if (schema.minimum !== undefined && value < schema.minimum) push('minimum', 'number below ' + schema.minimum);
    if (schema.maximum !== undefined && value > schema.maximum) push('maximum', 'number above ' + schema.maximum);
    if (schema.exclusiveMinimum !== undefined && value <= schema.exclusiveMinimum) push('exclusiveMinimum', 'number must be > ' + schema.exclusiveMinimum);
    if (schema.exclusiveMaximum !== undefined && value >= schema.exclusiveMaximum) push('exclusiveMaximum', 'number must be < ' + schema.exclusiveMaximum);
  }

  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) push('minItems', 'array shorter than ' + schema.minItems);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) push('maxItems', 'array longer than ' + schema.maxItems);
    if (schema.items) {
      for (let i = 0; i < value.length; i++) {
        errors.push(...validateAgainst(schema.items, value[i], { root, pointer: pointer + '/' + i }));
      }
    }
    if (schema.uniqueItems) {
      const seen = new Set();
      for (const item of value) {
        const key = JSON.stringify(item);
        if (seen.has(key)) push('uniqueItems', 'array items must be unique');
        seen.add(key);
      }
    }
  }

  if (t === 'object') {
    if (schema.required) {
      for (const key of schema.required) {
        if (value[key] === undefined) push('required', 'missing required property ' + key, { property: key });
      }
    }
    const props = schema.properties || {};
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (props[key] === undefined && !(schema.patternProperties && Object.keys(schema.patternProperties).some((p) => new RegExp(p).test(key)))) {
          push('additionalProperties', 'unknown property ' + key, { property: key });
        }
      }
    }
    for (const key of Object.keys(props)) {
      if (value[key] !== undefined) {
        errors.push(...validateAgainst(props[key], value[key], { root, pointer: pointer + '/' + key }));
      }
    }
    if (schema.patternProperties) {
      for (const key of Object.keys(value)) {
        for (const p of Object.keys(schema.patternProperties)) {
          if (new RegExp(p).test(key)) {
            errors.push(...validateAgainst(schema.patternProperties[p], value[key], { root, pointer: pointer + '/' + key }));
          }
        }
      }
    }
    if (typeof schema.propertyNames === 'object') {
      for (const key of Object.keys(value)) {
        errors.push(...validateAgainst(schema.propertyNames, key, { root, pointer: pointer + '/' + key }));
      }
    }
  }

  if (schema.allOf) for (const sub of schema.allOf) errors.push(...validateAgainst(sub, value, { root, pointer }));
  if (schema.anyOf) {
    const matches = schema.anyOf.filter((sub) => validateAgainst(sub, value, { root, pointer }).length === 0);
    if (matches.length === 0) push('anyOf', 'value does not match any allowed shape');
  }
  if (schema.oneOf) {
    const matches = schema.oneOf.filter((sub) => validateAgainst(sub, value, { root, pointer }).length === 0);
    if (matches.length !== 1) push('oneOf', 'value must match exactly one shape');
  }
  if (schema.not) {
    if (validateAgainst(schema.not, value, { root, pointer }).length === 0) push('not', 'value matches disallowed shape');
  }

  return errors;
}

const schemaCache = {};
function loadSchema(name) {
  if (schemaCache[name]) return schemaCache[name];
  const path = require('path');
  const file = path.join(__dirname, '..', '..', 'schemas', name.replace(/\.json$/, '') + '.schema.json');
  const schema = require(file);
  schemaCache[name] = schema;
  return schema;
}

function validateSchema(name, value) {
  const schema = typeof name === 'string' ? loadSchema(name) : name;
  const errors = validateAgainst(schema, value, { root: schema });
  return { ok: errors.length === 0, errors, schema: typeof name === 'string' ? name : schema.title || 'inline' };
}

function formatErrors(errors) {
  return errors.map((e) => e.path + ': ' + e.message + (e.code ? ' [' + e.code + ']' : '')).join('\n');
}

module.exports = { validateAgainst, validateSchema, loadSchema, formatErrors, typeOf };
