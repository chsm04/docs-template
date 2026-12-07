import { buildCtx } from './context.js';
import { checkAllow, checkDateName, checkSchema, checkTopicDup, checkRecordsLink, checkGenerated } from './checks/work.js';
import { checkSources, checkUncited } from './checks/work-records.js';
import { checkRecordSchema, checkSupersede } from './checks/records.js';

const WORK = [checkAllow, checkDateName, checkSchema, checkTopicDup, checkRecordsLink, checkGenerated, checkSources, checkUncited];
const RECORDS = [checkRecordSchema, checkSupersede];

export function run(root, env = process.env) {
  const ctx = buildCtx(root, env);
  const checks = ctx.config.mode === 'records' ? RECORDS : WORK;
  return checks.flatMap((check) => check(ctx));
}
