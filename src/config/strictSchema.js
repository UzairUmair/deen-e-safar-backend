// Provider transport requires all object properties in required. Application
// validators remain independent and can accept older, compatible responses.
export function strictSchema(value){
 if(!value||typeof value!=='object')return value;
 const schema={...value};delete schema.$schema;delete schema.default;
 if(schema.properties){schema.properties=Object.fromEntries(Object.entries(schema.properties).map(([key,child])=>[key,strictSchema(child)]));schema.required=Object.keys(schema.properties);schema.additionalProperties=false;}
 if(schema.items)schema.items=strictSchema(schema.items);
 for(const key of ['anyOf','oneOf','allOf','prefixItems'])if(Array.isArray(schema[key]))schema[key]=schema[key].map(strictSchema);
 if(schema.$defs)schema.$defs=Object.fromEntries(Object.entries(schema.$defs).map(([key,child])=>[key,strictSchema(child)]));
 return schema;
}
